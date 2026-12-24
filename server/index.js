const express = require("express");
require("dotenv").config();
const { Server } = require("socket.io");
const { createServer } = require("http");
const jwt = require("jsonwebtoken");
const cors = require("cors");
const connectDB = require("./config/connectDb");
const Room = require("./models/Room");
const User = require("./models/User");
const authRoutes = require("./routes/auth");
const chatRoutes = require("./routes/chat");
const roomRoutes = require("./routes/room");
const messageRoutes = require("./routes/messages");
const userRoutes = require("./routes/users");
const { protect } = require("./middleware/authMiddleware");

connectDB();

const app = express();
const server = createServer(app);

// CORS configuration

app.use(
  cors({
    origin: [process.env.FRONTEND_URL, "http://localhost:4000"],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL,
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

let onlineUsers = []; // Yahan hum sab online users ko store karenge

const addUser = (userData, socketId) => {
  // Check karte hain user pehle se list mein toh nahi
  !onlineUsers.some((user) => user.userId === userData.userId) &&
    onlineUsers.push({
      userId: userData.userId,
      socketId,
      username: userData?.username,
    });
};

const removeUser = (socketId) => {
  onlineUsers = onlineUsers.filter((user) => user.socketId !== socketId);
};

// Join only rooms the authenticated user belongs to.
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
  io.emit("getUsers", onlineUsers);
};

const handleTyping = (socket, user) => {
  console.log(user, "is Typing...");
  socket.broadcast.emit("user-typing", user);
};

const handleStopTyping = (socket, user) => {
  socket.broadcast.emit("user-stop-typing", user);
  console.log(user, "stopped Typing...");
};

const handleEditMessage = (socket, data) => {
  console.log("Message Edited:", data.messageId);
  io.to(data.roomId).emit("message-updated", data);
};

const handleDeleteMessage = (socket, data) => {
  io.to(data.roomId).emit("message-deleted", data);
};

const handleDeleteChat = (socket, data) => {
  io.to(data.roomId).emit("chat-deleted", data);
};

const handleEditGroupName = (socket, data) => {
  io.to(data.roomId).emit("group-name-updated", data);
};

const handleDisconnect = (socket) => {
  removeUser(socket.id);
  io.emit("getUsers", onlineUsers);
};

// Keep event registration separate from the event behavior for easier scanning.
const registerSocketHandlers = (socket) => {
  console.log("a user connected", socket.id);

  socket.on("joinRoom", handleRoomJoin.bind(null, socket));
  socket.on("addUser", handleAddUser.bind(null, socket));
  socket.on("typing", handleTyping.bind(null, socket));
  socket.on("stop-typing", handleStopTyping.bind(null, socket));
  socket.on("edit-message", handleEditMessage.bind(null, socket));
  socket.on("delete-message", handleDeleteMessage.bind(null, socket));
  socket.on("delete-chat", handleDeleteChat.bind(null, socket));
  socket.on("edit-group-name", handleEditGroupName.bind(null, socket));
  socket.on("disconnect", handleDisconnect.bind(null, socket));
};

io.on("connection", registerSocketHandlers);

app.use(express.json());

app.use("/api/auth/", authRoutes);

app.use("/api/", protect, chatRoutes);

app.use("/api/rooms", protect, roomRoutes);
app.use("/api/messages", protect, messageRoutes);
app.use("/api/users", protect, userRoutes);

const handleRootRequest = (req, res) => {
  res.send("Say Hello To Your Chat App!");
};
app.get("/", handleRootRequest);

const handleServerListening = () =>
  console.log(`Server is running on port ${process.env.PORT}`);
server.listen(process.env.PORT, handleServerListening);
