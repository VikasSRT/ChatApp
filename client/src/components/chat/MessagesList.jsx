import { useAuth } from "@/context/AuthContext";
import useChatStore from "@/stores/useChatStore";
import { formatDateLabel, isSameDay } from "@/utils/dateUtils";
import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock3,
  Copy,
  MessageCircle,
  MoreVertical,
  Pencil,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useRef,
} from "react";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "../ui/input";
import useUIStore from "@/stores/useUIStore";

const MessagesList = ({ messagesEndRef, searchState, matchedMessages }) => {
  const { userData } = useAuth();
  const {
    messages,
    loadingMessages,
    isTyping,
    typingUsers,
    editMessageHandler,
    retryMessageHandler,
    hasMoreMessages,
    loadingOlderMessages,
    loadOlderMessages,
    activeChatUser,
    markRoomRead,
  } = useChatStore();
  const { openDeleteMessageModal } = useUIStore();

  // Local state for editing
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editText, setEditText] = useState("");
  const [copyAnnouncement, setCopyAnnouncement] = useState("");
  const messageRefs = useRef({});
  const timelineRef = useRef(null);
  const topSentinelRef = useRef(null);
  const nearBottomRef = useRef(true);

  useEffect(() => {
    if (!activeChatUser?.id || loadingMessages) return;

    const markVisibleRoomRead = () => {
      if (document.visibilityState === "visible") {
        markRoomRead(activeChatUser.id);
      }
    };

    markVisibleRoomRead();
    document.addEventListener("visibilitychange", markVisibleRoomRead);
    return () =>
      document.removeEventListener("visibilitychange", markVisibleRoomRead);
  }, [activeChatUser?.id, loadingMessages, markRoomRead, messages.length]);

  const handleCopyMessage = async (content) => {
    try {
      await navigator.clipboard.writeText(String(content ?? ""));
      setCopyAnnouncement("Message copied");
    } catch {
      setCopyAnnouncement("Could not copy message");
    }
    window.setTimeout(() => setCopyAnnouncement(""), 1800);
  };

  // Function to start editing
  const handleEditClick = (msg) => {
    setEditingMessageId(msg._id);
    setEditText(msg.content);
  };

  // Function to cancel editing
  const handleCancelEdit = () => {
    setEditingMessageId(null);
    setEditText("");
  };

  const handleLoadOlderMessages = useCallback(async () => {
    if (!hasMoreMessages || loadingOlderMessages) return;

    const timeline = timelineRef.current;
    const previousScrollHeight = timeline?.scrollHeight || 0;

    try {
      await loadOlderMessages();
    } catch {
      return;
    }

    requestAnimationFrame(() => {
      if (!timeline) return;
      const heightAdded = timeline.scrollHeight - previousScrollHeight;
      timeline.scrollTop += heightAdded;
    });
  }, [hasMoreMessages, loadingOlderMessages, loadOlderMessages]);

  const handleRetryMessage = (clientTempId) => {
    retryMessageHandler(clientTempId);
  };

  useLayoutEffect(() => {
    if (!activeChatUser?.id || loadingMessages) return;

    const timeline = timelineRef.current;
    if (timeline) {
      timeline.scrollTop = timeline.scrollHeight;
      nearBottomRef.current = true;
    }
  }, [activeChatUser?.id, loadingMessages]);

  useLayoutEffect(() => {
    if (!nearBottomRef.current || loadingOlderMessages) return;

    const timeline = timelineRef.current;
    if (timeline) {
      timeline.scrollTop = timeline.scrollHeight;
    }
  }, [messages.length, isTyping, loadingOlderMessages]);

  useEffect(() => {
    const sentinel = topSentinelRef.current;
    if (!sentinel || !hasMoreMessages) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          handleLoadOlderMessages();
        }
      },
      { root: timelineRef.current, threshold: 0.1 },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreMessages, loadingOlderMessages, handleLoadOlderMessages]);

  const handleTimelineScroll = () => {
    const timeline = timelineRef.current;
    if (!timeline) return;

    const distanceFromBottom =
      timeline.scrollHeight - timeline.scrollTop - timeline.clientHeight;
    nearBottomRef.current = distanceFromBottom < 120;
  };

  // Scroll to matched message
  useEffect(() => {
    const handleScrollToMatch = (event) => {
      const index = event.detail;
      if (matchedMessages[index]) {
        const messageId = matchedMessages[index].messageId;
        setTimeout(() => {
          messageRefs.current[messageId]?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        }, 100);
      }
    };

    window.addEventListener("scrollToMatch", handleScrollToMatch);
    return () =>
      window.removeEventListener("scrollToMatch", handleScrollToMatch);
  }, [matchedMessages]);

  // Function to submit edit
  const handleUpdate = async (messageId) => {
    if (!editText.trim()) return;
    try {
      await editMessageHandler(messageId, { content: editText });
      setEditingMessageId(null);
      setEditText("");
    } catch (error) {
      console.error("Failed to update message", error);
    }
  };

  // Function to render highlighted text
  const renderHighlightedText = (text, searchTerm, messageId) => {
    if (!searchTerm.trim()) return text;

    const regex = new RegExp(
      `(${searchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`,
      "gi",
    );
    const parts = text.split(regex);
    const isCurrentMatch =
      searchState.searchTerm &&
      matchedMessages[searchState.currentMatchIndex]?.messageId === messageId;

    return parts.map((part, idx) => {
      if (part.toLowerCase() === searchTerm.toLowerCase()) {
        return (
          <span
            key={idx}
            className={`${
              isCurrentMatch
                ? "rounded-sm bg-amber-300 px-0.5 font-bold text-gray-950 ring-1 ring-amber-500/70"
                : "rounded-sm bg-yellow-100 px-0.5 text-gray-950"
            }`}
          >
            {part}
          </span>
        );
      }
      return part;
    });
  };

  return (
    <div
      ref={timelineRef}
      onScroll={handleTimelineScroll}
      className="message-timeline flex-1 overflow-y-auto p-4 bg-amber-50/60 custom-scrollbar"
    >
      {loadingMessages ? (
        <div className="flex justify-center py-8">
          <div className="w-8 h-8 border-4 border-violet-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : messages?.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-full text-muted-foreground opacity-60">
          <div className="bg-amber-100 p-4 rounded-full mb-3">
            <MessageCircle className="h-8 w-8 text-amber-600" />
          </div>
          <p className="text-sm font-medium">No messages yet. Say hello! 👋</p>
        </div>
      ) : (
        <>
          {hasMoreMessages && (
            <div
              ref={topSentinelRef}
              className="h-px w-full"
              aria-hidden="true"
            />
          )}
          {hasMoreMessages && (
            <div className="flex justify-center mb-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loadingOlderMessages}
                onClick={handleLoadOlderMessages}
              >
                {loadingOlderMessages
                  ? "Loading older messages..."
                  : "Load older messages"}
              </Button>
            </div>
          )}
          {messages.map((msg, index) => {
            const messageKey = msg.clientTempId || msg._id;
            const isStartOfDay =
              index === 0 ||
              !isSameDay(
                new Date(messages[index - 1].createdAt),
                new Date(msg.createdAt),
              );

            const isCurrentUser = msg?.sender?._id === userData?.userId;
            const readByCount = (msg.readBy || []).filter(
              (receipt) =>
                String(receipt.user?._id || receipt.user) !==
                String(userData?.userId),
            ).length;
            const isEditing = editingMessageId === msg._id;
            const isSequence =
              index > 0 &&
              messages[index - 1]?.sender?._id === msg?.sender?._id;

            return (
              <React.Fragment key={messageKey || index}>
                {/* Date separator - now inside the scrollable area */}
                {isStartOfDay && (
                  <div className="flex justify-center my-4">
                    <span className="bg-gray-200 text-gray-600 px-3 py-1 rounded-full text-xs">
                      {formatDateLabel(msg.createdAt)}
                    </span>
                  </div>
                )}

                {/* Message bubble */}
                <div
                  className={`flex w-full group ${
                    isCurrentUser ? "justify-end" : "justify-start"
                  } ${isSequence ? "mt-1" : "mt-4"}`}
                >
                  {/* Avatar: Only show for others, and only if it's the start of a sequence or standalone */}
                  {!isCurrentUser && (
                    <div
                      className={`flex flex-col justify-end mr-2 w-8 ${
                        isSequence ? "invisible" : ""
                      } ${msg.status === "pending" ? "opacity-75" : ""}`}
                    >
                      <div className="theme-avatar h-8 w-8 rounded-full flex items-center justify-center">
                        <span className="font-bold text-xs uppercase">
                          {msg?.sender?.username?.charAt(0)}
                        </span>
                      </div>
                    </div>
                  )}

                  <div
                    className={`flex min-w-0 items-end gap-2 max-w-[calc(100%-40px)] sm:max-w-[75%] ${
                      isCurrentUser ? "flex-row-reverse" : "flex-row"
                    }`}
                  >
                    <div
                      className={`relative min-w-0 max-w-full px-4 py-2 shadow-sm transition-all ${
                        isCurrentUser
                          ? "chat-bubble chat-bubble-sent bg-violet-600 text-white rounded-2xl rounded-tr-sm"
                          : "chat-bubble chat-bubble-received bg-white text-gray-800 border border-gray-100 rounded-2xl rounded-tl-sm"
                      }`}
                    >
                      {/* Username: Only show for others in group chats */}
                      {!isCurrentUser && !isSequence && (
                        <span className="text-[11px] font-bold text-violet-600 block mb-1">
                          {msg?.sender?.username}
                        </span>
                      )}

                      {/* Conditional Rendering: Edit Input vs Text */}
                      {isEditing ? (
                        <div className="flex flex-col space-y-2 min-w-[220px]">
                          <Input
                            multiline="true"
                            className={`min-h-10 text-sm border-none focus-visible:ring-1 focus-visible:ring-offset-0 ${
                              isCurrentUser
                                ? "bg-white/10 text-white placeholder:text-white/50 focus-visible:ring-white/30"
                                : "bg-gray-50 text-black focus-visible:ring-violet-400"
                            }`}
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleUpdate(msg._id);
                              if (e.key === "Escape") handleCancelEdit();
                            }}
                            autoFocus
                          />
                          <div className="flex justify-end gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className={`h-6 w-6 hover:bg-black/10 cursor-pointer ${
                                isCurrentUser
                                  ? "text-red-200 hover:text-red-100"
                                  : "text-red-500 hover:text-red-600"
                              }`}
                              onClick={handleCancelEdit}
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className={`h-6 w-6 hover:bg-black/10 cursor-pointer ${
                                isCurrentUser
                                  ? "text-green-200 hover:text-green-100"
                                  : "text-green-600 hover:text-green-700"
                              }`}
                              onClick={() => handleUpdate(msg._id)}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-end gap-2">
                          <p
                            ref={(el) => {
                              if (el) {
                                messageRefs.current[messageKey] = el;
                                if (msg._id) messageRefs.current[msg._id] = el;
                              }
                            }}
                            className={`min-w-0 max-w-full break-words text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] ${
                              isCurrentUser ? "text-white" : "text-gray-800"
                            }`}
                          >
                            {searchState.searchTerm
                              ? renderHighlightedText(
                                  typeof msg?.content === "object"
                                    ? JSON.stringify(msg.content)
                                    : msg?.content,
                                  searchState.searchTerm,
                                  msg._id,
                                )
                              : typeof msg?.content === "object"
                                ? JSON.stringify(msg.content)
                                : msg?.content}
                            {msg.isEdited && (
                              <span className="text-[10px] ml-1 opacity-60 italic">
                                (edited)
                              </span>
                            )}
                          </p>
                          <span
                            className={`text-[10px] min-w-fit ${
                              isCurrentUser
                                ? "text-violet-200"
                                : "text-gray-400"
                            }`}
                          >
                            {new Date(msg?.createdAt)?.toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      )}
                      {msg.status === "pending" && (
                        <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-violet-200">
                          <Clock3 className="h-3 w-3" />
                          <span>Sending</span>
                        </div>
                      )}
                      {msg.status === "failed" && (
                        <div className="mt-1 flex flex-wrap items-center justify-end gap-1 text-[10px] text-red-200">
                          <AlertCircle className="h-3 w-3" />
                          <span>
                            {msg.sendError || "Message failed to send"}
                          </span>
                          {msg.retryable && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-2 text-[10px] text-white hover:bg-white/15"
                              onClick={() =>
                                handleRetryMessage(msg.clientTempId)
                              }
                            >
                              <RefreshCw className="mr-1 h-3 w-3" /> Retry
                            </Button>
                          )}
                        </div>
                      )}
                      {isCurrentUser && readByCount > 0 && (
                        <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-violet-200">
                          <CheckCheck className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {activeChatUser?.isGroup
                              ? `Read by ${readByCount}`
                              : "Read"}
                          </span>
                        </div>
                      )}
                    </div>

                    {msg.status !== "pending" &&
                      msg.status !== "failed" &&
                      !isEditing && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="message-action-trigger h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity duration-200 rounded-full hover:bg-gray-200/50"
                            >
                              <MoreVertical className="h-3.5 w-3.5 text-gray-500" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="message-action-menu w-32 rounded-xl border border-gray-200 bg-white/95 backdrop-blur-sm shadow-lg p-1"
                          >
                            <DropdownMenuItem
                              onClick={() => handleCopyMessage(msg.content)}
                              className="message-action-item cursor-pointer text-xs rounded-lg py-2 px-3"
                            >
                              <span className="flex items-center">
                                <Copy className="mr-2 h-3.5 w-3.5" /> Copy
                              </span>
                            </DropdownMenuItem>
                            {isCurrentUser && (
                              <>
                                <DropdownMenuItem
                                  onClick={() => handleEditClick(msg)}
                                  className="message-action-item message-action-edit cursor-pointer text-xs rounded-lg py-2 px-3"
                                >
                                  <span className="flex items-center">
                                    <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
                                  </span>
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => openDeleteMessageModal(msg)}
                                  className="message-action-item message-action-delete cursor-pointer text-xs rounded-lg py-2 px-3"
                                >
                                  <span className="flex items-center">
                                    <Trash2 className="mr-2 h-3.5 w-3.5" />{" "}
                                    Delete
                                  </span>
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </>
      )}

      {/* Improved Typing Indicator */}
      {isTyping && (
        <div className="flex items-center gap-2 mt-4 ml-10 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <div className="typing-indicator bg-white border border-gray-100 shadow-sm rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-3">
            <span className="text-xs font-medium text-gray-500">
              {typingUsers?.length > 2
                ? "Several people are typing"
                : `${typingUsers?.map((c) => c.username).join(", ")} is typing`}
            </span>
            <div className="flex space-x-1">
              <span
                className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce"
                style={{ animationDelay: "0ms" }}
              />
              <span
                className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce"
                style={{ animationDelay: "150ms" }}
              />
              <span
                className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce"
                style={{ animationDelay: "300ms" }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Auto-scroll anchor */}
      <div ref={messagesEndRef} />
      <span className="sr-only" role="status" aria-live="polite">
        {copyAnnouncement}
      </span>
    </div>
  );
};

export default MessagesList;
