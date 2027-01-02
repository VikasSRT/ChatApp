// stores/useChatStore.js
import { create } from "zustand";
import { connectWS } from "@/lib/connectWS";
import {
  fetchChats,
  fetchMessages,
  sendMessage as sendMsgApi,
  createRoom,
  createGroupChat,
  deleteMessage,
  editMessage,
  deleteChat,
  editGroupName,
} from "@/services/chatService";

// Give each send attempt a stable key that can be reused by its retries.
const createClientTempId = () =>
  globalThis.crypto?.randomUUID?.() ||
  `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;

// Reconcile the REST response and socket event without rendering one message twice.
const mergeCanonicalMessage = (messages, message) => {
  const matches = (existing) =>
    (message._id && existing._id === message._id) ||
    (message.clientTempId && existing.clientTempId === message.clientTempId);
  const firstMatch = messages.findIndex(matches);

  if (firstMatch === -1) {
    return [...messages, { ...message, status: "sent" }];
  }

  return messages.reduce((result, existing, index) => {
    if (index === firstMatch) {
      result.push({ ...existing, ...message, status: "sent" });
    } else if (!matches(existing)) {
      result.push(existing);
    }
    return result;
  }, []);
};

const upsertChat = (chats, incomingChat) => {
  const chatId = String(incomingChat.id || incomingChat._id);
  const existingChat = chats.find((chat) => String(chat.id) === chatId);
  const mergedChat = existingChat
    ? {
        ...existingChat,
        ...incomingChat,
        id: chatId,
        lastMessage: existingChat.lastMessage || incomingChat.lastMessage,
      }
    : { ...incomingChat, id: chatId };
  const updatedChats = existingChat
    ? chats.map((chat) => (String(chat.id) === chatId ? mergedChat : chat))
    : [...chats, mergedChat];

  return updatedChats.sort(
    (first, second) => new Date(second.updatedAt) - new Date(first.updatedAt),
  );
};

const useChatStore = create((set, get) => {
  // Initialize WebSocket
  const socket = connectWS();
  let hasConnected = false;
  let currentSocketUserData = null;
  let messageRequestVersion = 0;

  const sendMessageAttempt = async (payload) => {
    set((state) => ({
      messages:
        state.activeChatUser?.id === payload.roomId
          ? state.messages.map((item) =>
              item.clientTempId === payload.clientTempId
                ? {
                    ...item,
                    status: "pending",
                    retryable: false,
                    sendError: null,
                  }
                : item,
            )
          : state.messages,
      pendingMessagesByRoom: {
        ...state.pendingMessagesByRoom,
        [payload.roomId]: (
          state.pendingMessagesByRoom[payload.roomId] || []
        ).map((item) =>
          item.clientTempId === payload.clientTempId
            ? { ...item, status: "pending", retryable: false, sendError: null }
            : item,
        ),
      },
    }));

    try {
      const response = await sendMsgApi(payload);
      const data = response.data;

      set((state) => {
        const messages =
          state.activeChatUser?.id === data.roomId
            ? mergeCanonicalMessage(state.messages, data)
            : state.messages;
        const chats = state.chats
          .map((chat) =>
            chat.id === data.roomId
              ? { ...chat, lastMessage: data, updatedAt: data.createdAt }
              : chat,
          )
          .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
        const pendingMessagesByRoom = { ...state.pendingMessagesByRoom };
        pendingMessagesByRoom[data.roomId] = (
          pendingMessagesByRoom[data.roomId] || []
        ).filter((item) => item.clientTempId !== data.clientTempId);
        if (pendingMessagesByRoom[data.roomId].length === 0) {
          delete pendingMessagesByRoom[data.roomId];
        }

        return { messages, chats, pendingMessagesByRoom };
      });

      return data;
    } catch (error) {
      const status = error?.response?.status;
      const retryable = !status || status >= 500;
      const sendError =
        error?.response?.data?.message ||
        (retryable
          ? "Message failed to send. Retry?"
          : "Message was rejected.");

      set((state) => ({
        messages:
          state.activeChatUser?.id === payload.roomId
            ? state.messages.map((item) =>
                item.clientTempId === payload.clientTempId
                  ? { ...item, status: "failed", retryable, sendError }
                  : item,
              )
            : state.messages,
        pendingMessagesByRoom: {
          ...state.pendingMessagesByRoom,
          [payload.roomId]: (
            state.pendingMessagesByRoom[payload.roomId] || []
          ).map((item) =>
            item.clientTempId === payload.clientTempId
              ? { ...item, status: "failed", retryable, sendError }
              : item,
          ),
        },
      }));
      console.error("Failed to send message:", error);
      return null;
    }
  };

  // Reload missed server messages after reconnect while retaining unconfirmed sends.
  const refreshRoomMessages = async (roomId) => {
    try {
      const response = await fetchMessages(roomId);
      const loadedMessages = response.data?.messages || [];

      set((state) => {
        if (state.activeChatUser?.id !== roomId) return state;

        const pending = state.pendingMessagesByRoom[roomId] || [];
        const confirmedTempIds = new Set(
          loadedMessages.map((item) => item.clientTempId).filter(Boolean),
        );
        const remainingPending = pending.filter(
          (item) => !confirmedTempIds.has(item.clientTempId),
        );
        const reconciled = new Map();
        for (const existingMessage of state.messages) {
          reconciled.set(existingMessage._id || existingMessage.clientTempId, {
            ...existingMessage,
          });
        }
        for (const loadedMessage of loadedMessages) {
          reconciled.set(loadedMessage._id || loadedMessage.clientTempId, {
            ...loadedMessage,
            status: "sent",
          });
        }
        for (const pendingMessage of remainingPending) {
          const key = pendingMessage._id || pendingMessage.clientTempId;
          if (!reconciled.has(key)) {
            reconciled.set(key, pendingMessage);
          }
        }
        const messages = [...reconciled.values()].sort((first, second) => {
          const firstTime = new Date(first.createdAt).getTime();
          const secondTime = new Date(second.createdAt).getTime();
          return firstTime - secondTime;
        });
        const pendingMessagesByRoom = { ...state.pendingMessagesByRoom };
        if (remainingPending.length) {
          pendingMessagesByRoom[roomId] = remainingPending;
        } else {
          delete pendingMessagesByRoom[roomId];
        }

        return { messages, pendingMessagesByRoom };
      });
    } catch (error) {
      console.error("Failed to refresh messages after reconnect:", error);
    }
  };

  // Restore presence and active-room subscriptions on initial connect and reconnect.
  const handleSocketConnect = () => {
    if (currentSocketUserData?.userId) {
      socket.emit("addUser");
    }

    const activeChat = get().activeChatUser;
    if (activeChat?.id) {
      socket.emit("joinRoom", activeChat.id);
      if (hasConnected) {
        refreshRoomMessages(activeChat.id);
      }
    }

    hasConnected = true;
  };

  // Named listeners keep socket registration readable and allow precise cleanup.
  const handleOnlineUsersUpdated = (users) => {
    set({ onlineUsers: users });
  };

  const handleChatCreated = (chat) => {
    set((state) => ({ chats: upsertChat(state.chats, chat) }));
  };

  // Reconcile sender echoes and update the conversation preview for every room.
  const handleMessageReceived = (newMessage) => {
    set((state) => {
      const isActiveChat = state.activeChatUser?.id === newMessage.roomId;
      const updatedMessages = isActiveChat
        ? mergeCanonicalMessage(state.messages, newMessage)
        : state.messages;
      const pendingMessagesByRoom = { ...state.pendingMessagesByRoom };

      if (newMessage.clientTempId && pendingMessagesByRoom[newMessage.roomId]) {
        pendingMessagesByRoom[newMessage.roomId] = pendingMessagesByRoom[
          newMessage.roomId
        ].filter((item) => item.clientTempId !== newMessage.clientTempId);
        if (pendingMessagesByRoom[newMessage.roomId].length === 0) {
          delete pendingMessagesByRoom[newMessage.roomId];
        }
      }

      const updatedChats = state.chats
        .map((chat) => {
          if (chat.id === newMessage.roomId) {
            return {
              ...chat,
              lastMessage: newMessage,
              updatedAt: newMessage.createdAt,
            };
          }
          return chat;
        })
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

      return {
        messages: updatedMessages,
        chats: updatedChats,
        pendingMessagesByRoom,
      };
    });
  };

  const handleMessagesRead = ({ roomId, userId, messageIds, readAt }) => {
    const readMessageIds = new Set((messageIds || []).map(String));
    if (!readMessageIds.size) return;

    set((state) => ({
      messages:
        state.activeChatUser?.id === roomId
          ? state.messages.map((message) => {
              if (!readMessageIds.has(String(message._id))) return message;

              const readBy = message.readBy || [];
              if (
                readBy.some(
                  (receipt) =>
                    String(receipt.user?._id || receipt.user) === userId,
                )
              ) {
                return message;
              }

              return {
                ...message,
                readBy: [...readBy, { user: userId, readAt }],
              };
            })
          : state.messages,
    }));
  };

  const handleMessageDeleted = (data) => {
    set((state) => {
      const isActiveRoom = state.activeChatUser?.id === data?.roomId;
      const messages = isActiveRoom
        ? state.messages.filter((msg) => msg._id !== data?.messageId)
        : state.messages;

      const updatedChats = state.chats.map((chat) => {
        if (chat.id === data?.roomId) {
          return {
            ...chat,
            lastMessage: data?.lastMessage || null,
            updatedAt:
              data?.updatedAt || data?.lastMessage?.createdAt || new Date(),
          };
        }
        return chat;
      });

      return { messages, chats: updatedChats };
    });
  };

  const handleMessageUpdated = ({ messageId, newContent }) => {
    set((state) => {
      const roomId = String(newContent?.room || "");
      const isActiveRoom = state.activeChatUser?.id === roomId;
      const updatedMessages = isActiveRoom
        ? state.messages.map((msg) =>
            msg._id === messageId
              ? {
                  ...msg,
                  ...newContent,
                  content: newContent?.content,
                  isEdited: true,
                }
              : msg,
          )
        : state.messages;

      const updatedChats = state.chats
        .map((chat) => {
          if (chat.id === roomId) {
            return {
              ...chat,
              lastMessage: newContent,
              updatedAt: newContent?.updatedAt,
            };
          }
          return chat;
        })
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

      return { messages: updatedMessages, chats: updatedChats };
    });
  };

  const handleGroupMemberLeft = ({ roomId, userId }) => {
    set((state) => {
      const removeMember = (chat) => ({
        ...chat,
        members: (chat.members || []).filter(
          (member) => String(member._id) !== String(userId),
        ),
      });
      const chats = state.chats.map((chat) =>
        chat.id === roomId ? removeMember(chat) : chat,
      );
      const activeChatUser =
        state.activeChatUser?.id === roomId
          ? removeMember(state.activeChatUser)
          : state.activeChatUser;

      return { chats, activeChatUser };
    });
  };

  const handleUserStartedTyping = (user) => {
    set((state) => {
      if (state.activeChatUser?.id !== user.roomId) return state;

      return {
        typingUsers: state.typingUsers.some(
          (item) => item.userId === user.userId,
        )
          ? state.typingUsers
          : [...state.typingUsers, user],
        isTyping: true,
      };
    });
  };

  const handleUserStoppedTyping = (user) => {
    set((state) => {
      if (state.activeChatUser?.id !== user.roomId) return state;

      const typingUsers = state.typingUsers.filter(
        (item) => item.userId !== user.userId,
      );
      return { typingUsers, isTyping: typingUsers.length > 0 };
    });
  };

  const handleChatDeleted = (data) => {
    set((state) => {
      const updatedChats = state.chats.filter(
        (chat) => chat.id !== data?.roomId,
      );
      const isChatActive = state.activeChatUser?.id === data?.roomId;

      return {
        chats: updatedChats,
        activeChatUser: isChatActive ? null : state.activeChatUser,
        messages: isChatActive ? [] : state.messages,
      };
    });
  };

  const handleGroupNameUpdated = (data) => {
    set((state) => {
      const updatedChats = state.chats.map((chat) => {
        if (chat.id === data?.roomId) {
          return { ...chat, name: data?.newName };
        }
        return chat;
      });
      const updatedActiveChatUser =
        state.activeChatUser?.id === data?.roomId
          ? { ...state.activeChatUser, name: data?.newName }
          : state.activeChatUser;

      return { chats: updatedChats, activeChatUser: updatedActiveChatUser };
    });
  };

  return {
    // State
    chats: [],
    activeChatUser: null,
    messages: [],
    pendingMessagesByRoom: {},
    isTyping: false,
    typingUsers: [],
    message: "",
    onlineUsers: [],
    socket,

    // Loading states
    isChatsLoading: true,
    isChatLoadingError: null,
    loadingMessages: false,
    messagesLoadingError: null,
    loadingOlderMessages: false,
    hasMoreMessages: false,
    nextMessageCursor: null,

    // Actions
    setActiveChatUser: (chatUser) => set({ activeChatUser: chatUser }),
    setMessage: (text) => set({ message: text }),
    markRoomRead: (roomId) => {
      if (roomId) get().socket.emit("markRoomRead", { roomId });
    },

    getMessagesForUser: async (chatObj) => {
      if (!chatObj?.id) return;
      const requestVersion = ++messageRequestVersion;

      // Set loading state before API call
      set({ loadingMessages: true, messagesLoadingError: null });

      try {
        const response = await fetchMessages(chatObj.id);
        const data = response.data;
        if (requestVersion !== messageRequestVersion) return data;
        const pendingMessages = get().pendingMessagesByRoom[chatObj.id] || [];
        const loadedMessages = data?.messages || [];
        const confirmedTempIds = new Set(
          loadedMessages.map((item) => item.clientTempId).filter(Boolean),
        );
        const remainingPending = pendingMessages.filter(
          (item) => !confirmedTempIds.has(item.clientTempId),
        );
        const roomMessages = [
          ...loadedMessages,
          ...remainingPending.filter(
            (pending) =>
              !loadedMessages.some(
                (loaded) =>
                  loaded._id === pending._id ||
                  loaded.clientTempId === pending.clientTempId,
              ),
          ),
        ];

        get().socket.emit("joinRoom", chatObj.id);
        set((state) => {
          const pendingMessagesByRoom = { ...state.pendingMessagesByRoom };
          if (remainingPending.length) {
            pendingMessagesByRoom[chatObj.id] = remainingPending;
          } else {
            delete pendingMessagesByRoom[chatObj.id];
          }

          return {
            messages: roomMessages,
            activeChatUser: chatObj,
            loadingMessages: false,
            pendingMessagesByRoom,
            typingUsers: [],
            isTyping: false,
            loadingOlderMessages: false,
            hasMoreMessages: Boolean(data?.hasMore),
            nextMessageCursor:
              data?.nextCursor && typeof data.nextCursor === "object"
                ? data.nextCursor
                : null,
          };
        });

        return data;
      } catch (error) {
        console.error("Failed to fetch messages:", error);
        if (requestVersion === messageRequestVersion) {
          set({
            messages: [],
            loadingMessages: false,
            messagesLoadingError: error.message || "Failed to load messages",
          });
        }
        throw error;
      }
    },

    resetChatState: () => {
      get().cleanupSocket();
      get().disconnectSocket();
      set({
        chats: [],
        activeChatUser: null,
        messages: [],
        pendingMessagesByRoom: {},
        isTyping: false,
        typingUsers: [],
        message: "",
        onlineUsers: [],
        isChatsLoading: false,
        isChatLoadingError: null,
        loadingMessages: false,
        messagesLoadingError: null,
        loadingOlderMessages: false,
        hasMoreMessages: false,
        nextMessageCursor: null,
      });
    },

    loadOlderMessages: async () => {
      const { activeChatUser, nextMessageCursor, loadingOlderMessages } = get();
      if (!activeChatUser?.id || !nextMessageCursor || loadingOlderMessages)
        return;

      const requestedRoomId = activeChatUser.id;
      set({ loadingOlderMessages: true });
      try {
        const response = await fetchMessages(requestedRoomId, {
          limit: 50,
          before: nextMessageCursor?.before,
          beforeId: nextMessageCursor?.beforeId,
        });
        const data = response.data;
        set((state) => {
          if (state.activeChatUser?.id !== requestedRoomId) return state;

          const incomingIds = new Set(
            (data?.messages || []).map((message) => String(message._id)),
          );
          const existingMessages = state.messages.filter(
            (message) => !incomingIds.has(String(message._id)),
          );
          return {
            messages: [...(data?.messages || []), ...existingMessages],
            loadingOlderMessages: false,
            hasMoreMessages: Boolean(data?.hasMore),
            nextMessageCursor:
              data?.nextCursor && typeof data.nextCursor === "object"
                ? data.nextCursor
                : null,
          };
        });
        return data;
      } catch (error) {
        console.error("Failed to load older messages:", error);
        set((state) =>
          state.activeChatUser?.id === requestedRoomId
            ? { loadingOlderMessages: false }
            : state,
        );
        throw error;
      }
    },

    editMessageHandler: async (messageId, newContent) => {
      const { activeChatUser } = get();
      try {
        const response = await editMessage(newContent, messageId);
        const data = response.data;
        const roomId = String(data.roomId || activeChatUser?.id || "");

        set((state) => ({
          messages:
            state.activeChatUser?.id === roomId
              ? state.messages.map((item) =>
                  item._id === messageId
                    ? { ...item, ...data.data, isEdited: true }
                    : item,
                )
              : state.messages,
          chats: state.chats.map((chat) =>
            chat.id === roomId && chat.lastMessage?._id === messageId
              ? { ...chat, lastMessage: data.data }
              : chat,
          ),
        }));

        return true;
      } catch (error) {
        console.error("Failed to edit message:", error);
        throw error;
      }
    },

    deleteMessageHandler: async (messageId) => {
      try {
        const response = await deleteMessage(messageId);
        const data = response.data;
        handleMessageDeleted(data);

        return data;
      } catch (error) {
        console.error("Failed to delete messages:", error);
        throw error;
      }
    },

    sendMessageHandler: async (userData) => {
      const { activeChatUser, message, socket } = get();

      if (!message.trim() || !activeChatUser?.id) return;

      socket.emit("stop-typing", { roomId: activeChatUser.id });

      const payload = {
        roomId: activeChatUser.id,
        content: message.trim(),
        clientTempId: createClientTempId(),
      };
      const optimisticMessage = {
        ...payload,
        _id: undefined,
        sender: {
          _id: userData?.userId,
          username: userData?.username,
        },
        createdAt: new Date().toISOString(),
        status: "pending",
        retryable: false,
      };

      set((state) => ({
        message: "",
        messages:
          state.activeChatUser?.id === payload.roomId
            ? [...state.messages, optimisticMessage]
            : state.messages,
        pendingMessagesByRoom: {
          ...state.pendingMessagesByRoom,
          [payload.roomId]: [
            ...(state.pendingMessagesByRoom[payload.roomId] || []),
            optimisticMessage,
          ],
        },
      }));

      return sendMessageAttempt(payload);
    },

    retryMessageHandler: (clientTempId) => {
      const message = get().messages.find(
        (item) => item.clientTempId === clientTempId,
      );
      if (!message?.retryable) return;

      return sendMessageAttempt({
        roomId: message.roomId,
        content: message.content,
        clientTempId: message.clientTempId,
      });
    },

    startChatHandler: async (userData, user) => {
      try {
        const response = await createRoom({ userId: user._id });
        const data = response.data;
        const roomId = data.room._id || data.room.id;

        const chatObj = {
          id: roomId,
          isGroup: false,
          name: user?.username,
          type: data.room.type,
        };

        await get().getMessagesForUser(chatObj);
        return data;
      } catch (error) {
        console.error("Failed to start chat:", error);
        throw error;
      }
    },

    createGroupChatHandler: async (groupData) => {
      try {
        const response = await createGroupChat(groupData);
        const data = response.data;
        const roomId = data.room._id || data.room.id;
        const chatObj = {
          id: roomId,
          name: data.room.name,
          isGroup: true,
          type: data.room.type,
          members: data.room.members || [],
        };

        get().socket.emit("joinRoom", roomId);

        set((state) => ({
          chats: upsertChat(state.chats, { ...data.room, id: roomId }),
          activeChatUser: chatObj,
        }));

        try {
          await get().getMessagesForUser(chatObj);
        } catch (error) {
          console.error(
            "Group was created but its messages failed to load:",
            error,
          );
        }
        return data;
      } catch (error) {
        console.error("Failed to start chat:", error);
        throw error;
      }
    },

    deleteChatHandler: async (roomId) => {
      try {
        const response = await deleteChat(roomId);
        const data = response.data;

        const { activeChatUser } = get();

        // Update local state
        set((state) => {
          const updatedChats = state.chats.filter((chat) => chat.id !== roomId);

          return {
            chats: updatedChats,
            // If the deleted chat was active, reset it
            activeChatUser:
              activeChatUser?.id === roomId ? null : activeChatUser,
            messages: activeChatUser?.id === roomId ? [] : state.messages,
          };
        });

        return data;
      } catch (error) {
        console.error("Failed to delete chat:", error);
        throw error;
      }
    },

    editGroupNameHandler: async (roomId, newName) => {
      try {
        const response = await editGroupName(roomId, newName);
        const data = response.data;

        // Update local state
        set((state) => {
          const updatedChats = state.chats.map((chat) => {
            if (chat.id === roomId) {
              return {
                ...chat,
                name: data.room.name,
              };
            }
            return chat;
          });

          const updatedActiveChatUser =
            state.activeChatUser?.id === roomId
              ? { ...state.activeChatUser, name: data.room.name }
              : state.activeChatUser;

          return {
            chats: updatedChats,
            activeChatUser: updatedActiveChatUser,
          };
        });

        return data;
      } catch (error) {
        console.error("Failed to edit group name:", error);
        throw error;
      }
    },

    connectSocket: (userData) => {
      currentSocketUserData = userData;
      socket.off("connect", handleSocketConnect);
      socket.on("connect", handleSocketConnect);
      if (!socket.connected) {
        socket.connect();
      }
    },

    disconnectSocket: () => {
      const { socket } = get();
      socket.disconnect();
      hasConnected = false;
      currentSocketUserData = null;
    },

    // WebSocket event handlers
    setupSocketListeners: () => {
      const { socket } = get();
      socket.on("getUsers", handleOnlineUsersUpdated);
      socket.on("chat-created", handleChatCreated);
      socket.on("message received", handleMessageReceived);
      socket.on("messages-read", handleMessagesRead);
      socket.on("message-deleted", handleMessageDeleted);
      socket.on("message-updated", handleMessageUpdated);
      socket.on("user-typing", handleUserStartedTyping);
      socket.on("user-stop-typing", handleUserStoppedTyping);
      socket.on("member-left", handleGroupMemberLeft);
      socket.on("chat-deleted", handleChatDeleted);
      socket.on("group-name-updated", handleGroupNameUpdated);
    },

    cleanupSocket: () => {
      const { socket } = get();
      socket.off("message received", handleMessageReceived);
      socket.off("messages-read", handleMessagesRead);
      socket.off("message-deleted", handleMessageDeleted);
      socket.off("message-updated", handleMessageUpdated);
      socket.off("chat-deleted", handleChatDeleted);
      socket.off("group-name-updated", handleGroupNameUpdated);
      socket.off("user-typing", handleUserStartedTyping);
      socket.off("user-stop-typing", handleUserStoppedTyping);
      socket.off("member-left", handleGroupMemberLeft);
      socket.off("getUsers", handleOnlineUsersUpdated);
      socket.off("chat-created", handleChatCreated);
      socket.off("connect", handleSocketConnect);
    },

    // Initialize chats
    initializeChats: async () => {
      set({ isChatsLoading: true, isChatLoadingError: null });

      try {
        const response = await fetchChats();
        const data = response.data;
        set({ chats: data, isChatsLoading: false });
        return data;
      } catch (error) {
        console.error("Failed to fetch chats:", error);
        set({
          isChatLoadingError: error.message || "Failed to load chats",
          isChatsLoading: false,
        });
        throw error;
      }
    },
  };
});

export default useChatStore;
