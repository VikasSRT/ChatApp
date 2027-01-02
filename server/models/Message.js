// models/Message.js
const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    clientTempId: {
      type: String,
    },
    content: {
      type: String,
      trim: true,
      required: true,
      maxlength: 5000,
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
    readBy: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        readAt: {
          type: Date,
          required: true,
        },
      },
    ],
    // for future: files, images, etc.
    // attachments: [ ... ],
  },
  { timestamps: true },
);

messageSchema.index({ room: 1, createdAt: -1, _id: -1 });

messageSchema.index(
  { room: 1, sender: 1, clientTempId: 1 },
  {
    unique: true,
    partialFilterExpression: { clientTempId: { $type: "string" } },
  },
);

module.exports = mongoose.model("Message", messageSchema);
