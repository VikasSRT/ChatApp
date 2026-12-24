// controllers/chatControllers.js (add this function)

const Message = require("../models/Message");
const Room = require("../models/Room");

const formatMessage = (message, roomId) => ({
  _id: message._id,
  content: message.content,
  sender: message.sender,
  roomId: String(roomId),
  createdAt: message.createdAt,
  updatedAt: message.updatedAt,
  clientTempId: message.clientTempId,
});

const recoverExistingMessage = async (existingMessage, room, roomId, req) => {
  const latestMessage = await Message.findOne({ room: roomId })
    .sort({ createdAt: -1, _id: -1 })
    .select("_id");
  const isLatestMessage =
    latestMessage?._id.toString() === existingMessage._id.toString();
  const needsRoomRepair =
    isLatestMessage &&
    room.lastMessage?.toString() !== existingMessage._id.toString();

  if (needsRoomRepair) {
    room.lastMessage = existingMessage._id;
    room.updatedAt = new Date();
    await room.save();
  }

  await existingMessage.populate("sender", "username avatarUrl");
  const responseMessage = formatMessage(existingMessage, roomId);

  if (needsRoomRepair) {
    req.app
      .get("io")
      ?.to(String(roomId))
      .emit("message received", responseMessage);
  }

  return responseMessage;
};

const sendMessage = async (req, res) => {
  try {
    const { roomId, content, clientTempId } = req.body;
    const userId = req.user._id;

    // Validation
    if (
      !roomId ||
      typeof content !== "string" ||
      !content.trim() ||
      (clientTempId && typeof clientTempId !== "string")
    ) {
      return res.status(400).json({
        message: "Room ID and content are required",
      });
    }

    // 1. Verify user is in the room
    const room = await Room.findOne({
      _id: roomId,
      members: userId,
    });

    if (!room) {
      return res.status(403).json({
        message: "You don't have access to this chat",
      });
    }

    if (clientTempId) {
      const existingMessage = await Message.findOne({
        room: roomId,
        sender: userId,
        clientTempId,
      }).populate("sender", "username avatarUrl");

      if (existingMessage) {
        const responseMessage = await recoverExistingMessage(
          existingMessage,
          room,
          roomId,
          req,
        );
        return res.status(200).json(responseMessage);
      }
    }

    const message = new Message({
      room: roomId,
      sender: userId,
      content: content.trim(),
      ...(clientTempId ? { clientTempId } : {}),
    });

    try {
      await message.save();
    } catch (error) {
      if (error.code === 11000 && clientTempId) {
        const existingMessage = await Message.findOne({
          room: roomId,
          sender: userId,
          clientTempId,
        }).populate("sender", "username avatarUrl");

        if (existingMessage) {
          const responseMessage = await recoverExistingMessage(
            existingMessage,
            room,
            roomId,
            req,
          );
          return res.status(200).json(responseMessage);
        }
      }
      throw error;
    }

    room.lastMessage = message._id;
    room.updatedAt = Date.now();
    await room.save();

    await message.populate("sender", "username avatarUrl");
    const responseMessage = formatMessage(message, roomId);
    req.app
      .get("io")
      ?.to(String(roomId))
      .emit("message received", responseMessage);

    res.status(201).json(responseMessage);
  } catch (error) {
    console.error("Message error:", error);
    res.status(500).json({
      message: "Failed to send message",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// get messages for a chat

const getMessages = async (req, res) => {
  try {
    const { roomId } = req.params;
    const currentUserId = req.user._id;

    // 1. Verify user has access to this room
    const room = await Room.findOne({
      _id: roomId,
      members: currentUserId,
    });

    if (!room) {
      return res.status(403).json({
        message: "You don't have access to this chat",
      });
    }

    // 2. Fetch messages with proper population
    const messages = await Message.find({ room: roomId })
      .sort({ createdAt: 1 }) // Oldest first for proper display
      .populate({
        path: "sender",
        select: "username avatarUrl",
      });

    // 3. Format messages for frontend
    const formattedMessages = messages.map((msg) => ({
      _id: msg._id,
      content: msg.content,
      sender: msg.sender,
      roomId: String(roomId),
      clientTempId: msg.clientTempId,
      currentUserId,
      createdAt: msg.createdAt,
      updatedAt: msg.updatedAt,
    }));

    // 4. Return success
    res.status(200).json({
      messages: formattedMessages,
      roomId: roomId,
      chatType: room.type,
    });
  } catch (error) {
    console.error("Message fetch error:", error);
    res.status(500).json({
      message: "Failed to load messages",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// Edit message controller

const editMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { content } = req.body;
    const userId = req.user._id;

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({ message: "Content cannot be empty" });
    }

    // 1. Find message
    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({ message: "Message not found" });
    }

    const roomId = String(message.room);
    const room = await Room.findOne({ _id: roomId, members: userId }).select(
      "_id",
    );
    if (!room) {
      return res
        .status(403)
        .json({ message: "You don't have access to this chat" });
    }

    // Only the sender may edit a message while they are still a room member.
    if (message.sender.toString() !== userId.toString()) {
      return res
        .status(403)
        .json({ message: "You can only edit your own messages" });
    }

    message.content = content.trim();
    message.isEdited = true;
    await message.save();

    await message.populate("sender", "username avatarUrl");
    const updatedMessage = { ...message.toObject(), room: roomId };
    const eventData = {
      messageId: String(message._id),
      roomId,
      newContent: updatedMessage,
    };
    req.app.get("io")?.to(roomId).emit("message-updated", eventData);

    res.status(200).json({
      message: "Message updated successfully",
      data: updatedMessage,
      roomId,
    });
  } catch (error) {
    console.error("Edit message error:", error);
    res.status(500).json({ message: "Failed to edit message" });
  }
};

// Delete message controller

const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const currentUserId = req.user._id;

    // 1. Find message
    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    // 2. Check room access
    const room = await Room.findOne({
      _id: message.room,
      members: currentUserId,
    });

    if (!room) {
      return res.status(403).json({
        message: "You don't have access to this chat",
      });
    }

    // 3. Only sender can delete their message
    if (message.sender.toString() !== currentUserId.toString()) {
      return res.status(403).json({
        message: "You can only delete your own messages",
      });
    }

    // 4. Delete message
    await message.deleteOne();

    // Keep the room preview in sync if this deletion removed its last message.
    if (room.lastMessage?.toString() === messageId) {
      const lastMessage = await Message.findOne({ room: room._id }).sort({
        createdAt: -1,
        _id: -1,
      });

      room.lastMessage = lastMessage ? lastMessage._id : null;
      room.updatedAt = new Date();
      await room.save();
    }

    const currentLastMessage = room.lastMessage
      ? await Message.findById(room.lastMessage).populate(
          "sender",
          "username avatarUrl",
        )
      : null;
    const responseData = {
      messageId,
      roomId: String(room._id),
      updatedAt: room.updatedAt,
      lastMessage: currentLastMessage
        ? formatMessage(currentLastMessage, room._id)
        : null,
    };
    req.app
      .get("io")
      ?.to(String(room._id))
      .emit("message-deleted", responseData);

    res.status(200).json({
      message: "Message deleted successfully",
      ...responseData,
    });
  } catch (error) {
    console.error("Delete message error:", error);
    res.status(500).json({
      message: "Failed to delete message",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

module.exports = {
  sendMessage,
  getMessages,
  deleteMessage,
  editMessage,
};
