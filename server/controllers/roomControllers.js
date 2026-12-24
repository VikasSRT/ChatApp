const mongoose = require("mongoose");
const Room = require("../models/Room");
const User = require("../models/User");
const { validateGroupName } = require("../utils/validation");

const emitChatCreated = (req, room) => {
  const io = req.app.get("io");
  if (!io) return;

  for (const member of room.members) {
    const memberId = String(member._id);
    const userRoom = `user:${memberId}`;
    const visibleMembers = room.members.filter(
      (roomMember) => String(roomMember._id) !== memberId,
    );
    const otherMember = visibleMembers[0];
    const chat = {
      id: String(room._id),
      name:
        room.type === "direct"
          ? otherMember?.username || "Unknown User"
          : room.name,
      type: room.type,
      isGroup: room.type !== "direct",
      members: visibleMembers,
      avatarUrl: room.type === "direct" ? otherMember?.avatarUrl || null : null,
      lastMessage: null,
      updatedAt: room.updatedAt,
    };

    io.in(userRoom).socketsJoin(String(room._id));
    io.to(userRoom).emit("chat-created", chat);
  }
};

// Create 1-on-1 chat
const createDirectChat = async (req, res) => {
  try {
    const { userId } = req.body; // Target user ID
    const currentUserId = req.user._id;

    // Validation
    if (typeof userId !== "string" || !mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ message: "A valid user ID is required" });
    }

    if (userId === currentUserId.toString()) {
      return res.status(400).json({ message: "Cannot chat with yourself" });
    }

    if (!(await User.exists({ _id: userId }))) {
      return res.status(404).json({ message: "User not found" });
    }

    // Check for existing direct chat
    const existingRoom = await Room.findOne({
      type: "direct",
      members: { $all: [currentUserId, userId], $size: 2 },
    });

    if (existingRoom) {
      return res.status(200).json({
        message: "Room already exists",
        room: {
          _id: existingRoom._id,
          id: existingRoom._id,
          members: existingRoom.members,
          type: existingRoom.type,
        },
      });
    }

    // Create new room
    const room = await Room.create({
      type: "direct",
      members: [currentUserId, userId],
    });
    await room.populate("members", "username avatarUrl");
    emitChatCreated(req, room);

    res.status(201).json({
      message: "Direct chat created",
      room: {
        _id: room._id,
        id: room._id,
        members: room.members,
        type: room.type,
      },
    });
  } catch (error) {
    console.error("Direct chat creation failed:", error.message);
    res.status(500).json({ message: "Could not create the chat" });
  }
};

// Create group chat
const createGroupChat = async (req, res) => {
  try {
    const { name, members: memberIds } = req.body;
    const currentUserId = req.user._id;

    // Validation
    const groupName = validateGroupName(name);
    if (groupName.error) {
      return res.status(400).json({ message: groupName.error });
    }

    if (!Array.isArray(memberIds) || memberIds.length < 2) {
      return res.status(400).json({ message: "Min 2 members required" });
    }
    if (memberIds.some((memberId) => !mongoose.isValidObjectId(memberId))) {
      return res
        .status(400)
        .json({ message: "All members must have valid user IDs" });
    }

    // Prevent duplicate members
    const uniqueMembers = [
      ...new Set([...memberIds, currentUserId.toString()]),
    ];

    if (uniqueMembers.length !== memberIds.length + 1) {
      return res.status(400).json({ message: "Duplicate members not allowed" });
    }

    // Verify all users exist
    const validUsers = await User.find({
      _id: { $in: uniqueMembers },
    });

    if (validUsers.length !== uniqueMembers.length) {
      return res.status(400).json({ message: "Invalid member IDs" });
    }

    // Create room
    const room = await Room.create({
      name: groupName.value,
      type: "group",
      members: uniqueMembers,
      admins: [currentUserId], // Creator is admin
    });
    await room.populate("members", "username avatarUrl");
    emitChatCreated(req, room);

    res.status(201).json({
      message: "Group created",
      room: {
        _id: room._id,
        id: room._id,
        name: room.name,
        members: room.members,
        admins: room.admins,
        type: room.type,
      },
    });
  } catch (error) {
    console.error("Group creation failed:", error.message);
    res.status(500).json({ message: "Could not create the group" });
  }
};

module.exports = {
  createDirectChat,
  createGroupChat,
};
