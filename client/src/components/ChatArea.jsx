import React, { useEffect, useRef, useState } from "react";
import useChatStore from "@/stores/useChatStore";
import ChatHeader from "./chat/ChatHeader";
import MessageInput from "./chat/MessageInput";
import MessagesList from "./chat/MessagesList";

const ChatArea = () => {
  const { activeChatUser, message, messages } = useChatStore();
  const [searchState, setSearchState] = useState({
    searchTerm: "",
    showSearch: false,
    currentMatchIndex: 0,
  });
  const searchTerm = searchState.searchTerm.trim().toLowerCase();
  const matchedMessages = searchTerm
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
    : [];

  // NEW: Auto-scroll ref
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
    <main className="flex-1 flex flex-col min-h-0 overflow-hidden bg-card/30 backdrop-blur-sm">
      {/* Chat Header */}
      {activeChatUser?.id && (
        <ChatHeader
          searchState={searchState}
          setSearchState={setSearchState}
          totalMatches={matchedMessages.length}
        />
      )}

      {/* Messages Area */}
      <MessagesList
        messagesEndRef={messagesEndRef}
        searchState={searchState}
        matchedMessages={matchedMessages}
      />

      {/* Message Input Area */}
      {activeChatUser?.id && <MessageInput messagesEndRef={messagesEndRef} />}
    </main>
  );
};

export default ChatArea;
