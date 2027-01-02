const express = require("express");
require("dotenv").config();

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is required");
  process.exit(1);
}

const { Server } = require("socket.io");
const { createServer } = require("http");
const jwt = require("jsonwebtoken");
const cors = require("cors");
const mongoose = require("mongoose");
const connectDB = require("./config/connectDb");
const Room = require("./models/Room");
const Message = require("./models/Message");
const User = require("./models/User");
const authRoutes = require("./routes/auth");
const chatRoutes = require("./routes/chat");
const roomRoutes = require("./routes/room");
const messageRoutes = require("./routes/messages");
const userRoutes = require("./routes/users");
const { protect } = require("./middleware/authMiddleware");

const app = express();
const server = createServer(app);

// CORS configuration

const allowedOrigins = [
  process.env.FRONTEND_URL,
  "http://localhost:4000",
  "http://127.0.0.1:4000",
].filter(Boolean);

const configuredFrontendHost = (() => {
  try {
    return new URL(process.env.FRONTEND_URL).hostname;
  } catch {
    return null;
  }
})();

const isAllowedDevelopmentOrigin = (origin) => {
  if (process.env.NODE_ENV === "production") return false;

  try {
    const { hostname, port, protocol } = new URL(origin);
    const portNumber = Number(port);
    const isVitePort = portNumber >= 4000 && portNumber <= 4010;
    const isDevelopmentHost =
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === configuredFrontendHost;

    return protocol === "http:" && isVitePort && isDevelopmentHost;
  } catch {
    return false;
  }
};

const corsOrigin = (origin, callback) => {
  if (
    !origin ||
    allowedOrigins.includes(origin) ||
    isAllowedDevelopmentOrigin(origin)
  ) {
    return callback(null, true);
  }

  return callback(new Error("Origin is not allowed by CORS"));
};

app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    credentials: true,
  },
});
app.set("io", io);

// Verify the handshake token and store the trusted identity for socket handlers.
const authenticateSocket = async (socket, next) => {
  const handshakeToken =
    socket.handshake.auth?.token || socket.handshake.headers.authorization;
  const token =
    typeof handshakeToken === "string"
      ? handshakeToken.replace(/^Bearer\s+/i, "")
      : "";

  if (!token) {
    const error = new Error("Authentication required");
    error.data = { code: "AUTH_REQUIRED" };
    return next(error);
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.userId) {
      throw new Error("Invalid token claims");
    }
    const user = await User.findById(decoded.userId).select("username");
    if (!user) {
      throw new Error("User not found");
    }
    socket.data.userId = String(user._id);
    socket.data.username = decoded.username || user.username;
    return next();
  } catch {
    const error = new Error("Authentication required");
    error.data = { code: "AUTH_REQUIRED" };
    return next(error);
  }
};

io.use(authenticateSocket);

let onlineUsers = [];

const addUser = (userData, socketId) => {
  if (!onlineUsers.some((user) => user.socketId === socketId)) {
    onlineUsers.push({
      userId: userData.userId,
      socketId,
      username: userData?.username,
    });
  }
};

const removeUser = (socketId) => {
  onlineUsers = onlineUsers.filter((user) => user.socketId !== socketId);
};

const broadcastOnlineUsers = () => {
  const uniqueUsers = [
    ...new Map(onlineUsers.map((user) => [user.userId, user])).values(),
  ];
  io.emit("getUsers", uniqueUsers);
};

// Subscribe each tab to every current chat so inactive-chat messages arrive live.
const joinUserRooms = async (socket) => {
  try {
    const rooms = await Room.find({ members: socket.data.userId }).select(
      "_id",
    );
    const roomIds = rooms.map((room) => String(room._id));

    if (roomIds.length) {
      await socket.join(roomIds);
    }
  } catch (error) {
    console.error("Failed to join user chat rooms:", error.message);
  }
};

// Validate explicit room joins as well as automatically joined rooms.
const handleRoomJoin = async (socket, roomId) => {
  try {
    const room = await Room.findOne({
      _id: roomId,
      members: socket.data.userId,
    }).select("_id");

    if (room) {
      socket.join(String(roomId));
    } else {
      socket.emit("roomJoinError", { roomId });
    }
  } catch (error) {
    console.error("Room join failed:", error.message);
    socket.emit("roomJoinError", { roomId });
  }
};

const handleAddUser = (socket) => {
  removeUser(socket.id);
  addUser(
    { userId: socket.data.userId, username: socket.data.username },
    socket.id,
  );
  broadcastOnlineUsers();
};

const handleTyping = async (socket, { roomId } = {}) => {
  if (!roomId) return;

  try {
    const room = await Room.findOne({
      _id: roomId,
      members: socket.data.userId,
    }).select("_id");

    if (room) {
      socket.to(String(roomId)).emit("user-typing", {
        roomId: String(roomId),
        userId: socket.data.userId,
        username: socket.data.username,
      });
    }
  } catch (error) {
    console.error("Typing event failed:", error.message);
  }
};

const handleStopTyping = async (socket, { roomId } = {}) => {
  if (!roomId) return;

  try {
    const room = await Room.findOne({
      _id: roomId,
      members: socket.data.userId,
    }).select("_id");

    if (room) {
      socket.to(String(roomId)).emit("user-stop-typing", {
        roomId: String(roomId),
        userId: socket.data.userId,
        username: socket.data.username,
      });
    }
  } catch (error) {
    console.error("Stop-typing event failed:", error.message);
  }
};

const handleMarkRoomRead = async (socket, { roomId } = {}) => {
  if (!mongoose.isValidObjectId(roomId)) return;

  try {
    const room = await Room.findOne({
      _id: roomId,
      members: socket.data.userId,
    }).select("_id");

    if (!room) return;
    await socket.join(String(room._id));

    const unreadFilter = {
      room: room._id,
      sender: { $ne: socket.data.userId },
      "readBy.user": { $ne: socket.data.userId },
    };
    const batchSize = 500;
    let afterId = null;
    const readAt = new Date();
    while (true) {
      const batchFilter = {
        ...unreadFilter,
        ...(afterId ? { _id: { $gt: afterId } } : {}),
      };
      const unreadMessages = await Message.find(batchFilter)
        .sort({ _id: 1 })
        .limit(batchSize)
        .select("_id")
        .lean();

      if (!unreadMessages.length) break;

      const messageIds = unreadMessages.map((message) => message._id);
      await Message.updateMany(
        { ...unreadFilter, _id: { $in: messageIds } },
        { $push: { readBy: { user: socket.data.userId, readAt } } },
      );

      io.to(String(room._id)).emit("messages-read", {
        roomId: String(room._id),
        userId: socket.data.userId,
        messageIds: messageIds.map(String),
        readAt,
      });
      afterId = unreadMessages[unreadMessages.length - 1]._id;
    }
  } catch (error) {
    console.error("Mark-room-read event failed:", error.message);
  }
};

const handleDisconnect = (socket) => {
  removeUser(socket.id);
  broadcastOnlineUsers();
};

// Keep event registration separate from the event behavior for easier scanning.
const registerSocketHandlers = (socket) => {
  console.log("a user connected", socket.id);
  socket.join(`user:${socket.data.userId}`);

  socket.on("joinRoom", handleRoomJoin.bind(null, socket));
  socket.on("addUser", handleAddUser.bind(null, socket));
  socket.on("typing", handleTyping.bind(null, socket));
  socket.on("stop-typing", handleStopTyping.bind(null, socket));
  socket.on("markRoomRead", handleMarkRoomRead.bind(null, socket));
  socket.on("disconnect", handleDisconnect.bind(null, socket));
  joinUserRooms(socket);
};

io.on("connection", registerSocketHandlers);

app.use(express.json({ limit: "1mb" }));

app.use("/api/auth/", authRoutes);

app.use("/api/", protect, chatRoutes);

app.use("/api/rooms", protect, roomRoutes);
app.use("/api/messages", protect, messageRoutes);
app.use("/api/users", protect, userRoutes);

const handleRootRequest = (req, res) => {
  res.send("Say Hello To Your Chat App!");
};
app.get("/", handleRootRequest);

const port = Number(process.env.PORT) || 3000;

const handleServerListening = () => {
  console.log(`Server is running on port ${port}`);
  connectDB();
};

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.log(
      `Backend is already running on port ${port}; keeping the existing server. Set PORT to use another port.`,
    );
    mongoose.disconnect().finally(() => process.exit(0));
    return;
  }
  throw error;
});

server.listen(port, handleServerListening);

const shutdown = (signal) => {
  console.log(`Received ${signal}. Shutting down...`);
  io.close(() => {
    mongoose.disconnect().finally(() => process.exit(0));
  });
};

process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));
