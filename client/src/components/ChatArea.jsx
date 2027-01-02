import React, { useEffect, useMemo, useRef, useState } from "react";
import useChatStore from "@/stores/useChatStore";
import ChatHeader from "./chat/ChatHeader";
import MessageInput from "./chat/MessageInput";
import MessagesList from "./chat/MessagesList";
import { AlertCircle, MessageCircle } from "lucide-react";

const ChatArea = () => {
  const {
    activeChatUser,
    chats,
    isChatsLoading,
    isChatLoadingError,
    message,
    messages,
  } = useChatStore();
  const [searchState, setSearchState] = useState({
    searchTerm: "",
    showSearch: false,
    currentMatchIndex: 0,
  });
  const searchTerm = searchState.searchTerm.trim().toLowerCase();
  const matchedMessages = useMemo(
    () =>
      searchTerm
        ? messages
            .map((msg, messageIndex) => ({
              messageId: msg._id,
              messageIndex,
              content:
                typeof msg.content === "string"
                  ? msg.content
                  : JSON.stringify(msg.content ?? ""),
            }))
            .filter((msg) => msg.content.toLowerCase().includes(searchTerm))
        : [],
    [messages, searchTerm],
  );

  // Auto-scroll ref
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (!message.trim() || !activeChatUser?.id) {
      const { socket } = useChatStore.getState();
      socket.emit("stop-typing", { roomId: activeChatUser?.id });
      return;
    }

    const { socket } = useChatStore.getState();
    socket.emit("typing", { roomId: activeChatUser.id });

    const typingTimer = setTimeout(() => {
      socket.emit("stop-typing", { roomId: activeChatUser.id });
    }, 2000);

    return () => clearTimeout(typingTimer);
  }, [message, activeChatUser?.id]);

  return (
    <main className="chat-workspace flex-1 flex flex-col min-h-0 overflow-hidden bg-card/30 backdrop-blur-sm">
      {/* Chat Header */}
      {activeChatUser?.id && (
        <ChatHeader
          searchState={searchState}
          setSearchState={setSearchState}
          totalMatches={matchedMessages.length}
        />
      )}

      {/* Messages Area */}
      {activeChatUser?.id ? (
        <MessagesList
          messagesEndRef={messagesEndRef}
          searchState={searchState}
          matchedMessages={matchedMessages}
        />
      ) : (
        <div className="chat-empty-state flex flex-1 items-center justify-center p-8 text-center">
          <div className="max-w-sm">
            <div className="chat-empty-state__icon mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full">
              {isChatLoadingError ? (
                <AlertCircle className="h-6 w-6" />
              ) : (
                <MessageCircle className="h-6 w-6" />
              )}
            </div>
            <h2 className="text-lg font-semibold text-foreground">
              {isChatsLoading
                ? "Loading conversations..."
                : isChatLoadingError
                  ? "Couldn't load conversations"
                  : chats.length
                    ? "Select a chat to continue"
                    : "No conversations yet"}
            </h2>
            {!isChatsLoading && !isChatLoadingError && (
              <p className="mt-2 text-sm text-muted-foreground">
                {chats.length
                  ? "Choose a conversation from your list to pick up where you left off."
                  : "Search for someone or start a group chat to begin a conversation."}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Message Input Area */}
      {activeChatUser?.id && <MessageInput />}
    </main>
  );
};

export default ChatArea;
