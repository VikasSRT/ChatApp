import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  AlertCircle,
  MessageCircle,
  MoreVertical,
  Trash2,
  X,
  Edit2,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import useUIStore from "@/stores/useUIStore";
import useChatStore from "@/stores/useChatStore";
import { cn } from "@/lib/utils";
import { getOnlineStatus } from "@/utils/userUtils";
import { formatRelativeTime } from "@/utils/dateUtils";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

const ConversationSidebar = () => {
  const {
    setShowGroupModal,
    sidebarOpen,
    setSidebarOpen,
    openDeleteModal,
    openEditModal,
  } = useUIStore();
  const {
    chats,
    onlineUsers,
    isChatsLoading,
    isChatLoadingError,
    activeChatUser,
    setActiveChatUser,
    getMessagesForUser,
    initializeChats,
  } = useChatStore();

  const [openMenuId, setOpenMenuId] = useState(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (openMenuId !== null) {
        const menuButton = event.target.closest("[data-menu-button]");
        const menuContent = event.target.closest("[data-menu-content]");
        if (!menuButton && !menuContent) {
          setOpenMenuId(null);
        }
      }
    };

    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [openMenuId]);

  const handleInitializeChat = (chatObj) => {
    setSidebarOpen(false);

    if (chatObj?.id === activeChatUser?.id) return;
    setActiveChatUser(chatObj);
    getMessagesForUser(chatObj);
  };

  const handleOpenDelete = (e, chatObj) => {
    e.stopPropagation();
    setOpenMenuId(null);
    openDeleteModal(chatObj);
  };

  const handleToggleMenu = (event, chatId) => {
    event.stopPropagation();
    setOpenMenuId(openMenuId === chatId ? null : chatId);
  };

  const handleOpenEdit = (e, chatObj) => {
    e.stopPropagation();
    setOpenMenuId(null);
    openEditModal(chatObj);
  };

  const handleCloseSidebar = () => setSidebarOpen(false);

  const handleOpenGroupModal = () => setShowGroupModal(true);

  const handleRetryConversations = async () => {
    try {
      await initializeChats();
    } catch {
      // initializeChats already exposes the error state.
    }
  };

  return (
    <>
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close conversations"
          className="fixed inset-x-0 bottom-0 top-[112px] z-30 bg-black/35 backdrop-blur-[1px] md:hidden"
          onClick={handleCloseSidebar}
        />
      )}
      <aside
        className={`${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } app-sidebar md:translate-x-0 transition-transform duration-300 ease-in-out border-r bg-white w-[min(88vw,22rem)] md:w-80 lg:w-96 flex flex-col h-[calc(100dvh-112px)] md:h-full fixed md:static top-[112px] md:top-auto z-40`}
      >
        {/* Header Section */}
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <h2 className="text-lg font-semibold flex items-center text-gray-800">
            <MessageCircle className="mr-2 h-5 w-5 text-primary" />
            Your Conversations
          </h2>
        </div>

        {/* Conversations List */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {isChatsLoading ? (
            <div className="flex flex-col items-center justify-center h-full">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mb-2" />
              <p className="text-sm text-gray-500">Loading conversations...</p>
            </div>
          ) : isChatLoadingError ? (
            <div className="flex h-full items-center justify-center p-5">
              <div className="conversation-error-panel w-full max-w-xs rounded-lg border px-4 py-5 text-center">
                <div className="conversation-error-icon mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-semibold text-gray-800">
                  Couldn't load conversations
                </h3>
                <p className="mt-1 text-xs text-gray-500">
                  Check your connection and try again.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={handleRetryConversations}
                >
                  Retry
                </Button>
              </div>
            </div>
          ) : chats?.length === 0 && !isChatsLoading ? (
            <div className="flex flex-col items-center justify-center h-full p-6 text-center">
              <div className="w-16 h-16 mb-3 rounded-full bg-gray-100 flex items-center justify-center">
                <MessageCircle className="h-6 w-6 text-gray-400" />
              </div>
              <h3 className="font-medium text-gray-800 mb-1">
                No conversations yet
              </h3>
              <p className="text-sm text-gray-500 mb-4">
                Start a new chat to begin
              </p>
            </div>
          ) : (
            <div>
              {chats?.map((chatObj) => {
                const onlineStatus = getOnlineStatus(chatObj, onlineUsers);

                return (
                  <div
                    key={chatObj.id || chatObj._id}
                    className={cn(
                      "conversation-item cursor-pointer transition-colors duration-200 group relative",
                      String(activeChatUser?.id || activeChatUser?._id) ===
                        String(chatObj?.id || chatObj?._id)
                        ? "bg-gray-50 border-l-4 border-l-primary"
                        : "hover:bg-gray-50",
                    )}
                    onClick={() => handleInitializeChat(chatObj)}
                  >
                    <div className="p-4 flex items-center gap-4">
                      <div className="relative shrink-0">
                        <Avatar className="w-12 h-12 border border-gray-200">
                          <AvatarImage
                            src={chatObj?.avatar}
                            alt={chatObj?.name}
                          />
                          <AvatarFallback className="font-medium">
                            {chatObj?.name?.[0]?.toUpperCase() || "?"}
                          </AvatarFallback>
                        </Avatar>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white
                           ${
                             onlineStatus === "green"
                               ? "bg-green-500"
                               : onlineStatus === "blue"
                                 ? "bg-blue-500"
                                 : "bg-gray-500"
                           }`}
                            ></span>
                          </TooltipTrigger>
                          <TooltipContent
                            className="[&_svg]:hidden!"
                            align="right"
                            sideOffset={4}
                            side="right"
                          >
                            <p
                              className={`text-xs text-black ${
                                onlineStatus === "green"
                                  ? "bg-green-100"
                                  : onlineStatus === "blue"
                                    ? "bg-blue-100"
                                    : "bg-gray-100"
                              } px-2 py-1 rounded-full`}
                            >
                              {onlineStatus === "green"
                                ? "Online"
                                : onlineStatus === "blue"
                                  ? "Someone is online"
                                  : "Offline"}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </div>

                      <div className="flex-1 min-w-0 overflow-hidden">
                        <div className="flex justify-between items-baseline mb-1">
                          <h3 className="font-medium text-gray-800 truncate">
                            {chatObj?.name}
                          </h3>
                          <span className="conversation-timestamp text-xs text-gray-500 shrink-0 ml-2">
                            {formatRelativeTime(
                              chatObj?.lastMessage?.createdAt ||
                                chatObj?.updatedAt,
                            )}
                          </span>
                        </div>

                        <p className="text-sm text-gray-500 truncate">
                          {chatObj?.lastMessage?.content || "No messages yet"}
                        </p>
                      </div>

                      {/* Three Dots Menu */}
                      <div className="conversation-actions absolute right-3 top-3">
                        <button
                          data-menu-button
                          onClick={(event) =>
                            handleToggleMenu(event, chatObj.id)
                          }
                          className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-gray-200 rounded-lg"
                        >
                          <MoreVertical size={18} className="text-gray-600" />
                        </button>

                        {/* Dropdown Menu */}
                        {openMenuId === chatObj.id && (
                          <div
                            data-menu-content
                            className="absolute right-0 mt-1 w-44 bg-white border border-gray-200 rounded-lg shadow-lg z-50"
                          >
                            {/* Edit Group Name - Only for groups */}
                            {chatObj.isGroup && (
                              <button
                                onClick={(e) => handleOpenEdit(e, chatObj)}
                                className="w-full whitespace-nowrap px-3 py-2 text-left text-blue-600 hover:bg-blue-50 flex items-center gap-2 rounded-t-lg transition-colors"
                              >
                                <Edit2 size={16} />
                                Edit Group Name
                              </button>
                            )}

                            <button
                              onClick={(e) => handleOpenDelete(e, chatObj)}
                              className={`delete-chat-action w-full whitespace-nowrap px-3 py-2 text-left flex items-center gap-2 transition-colors ${
                                chatObj.isGroup ? "rounded-b-lg" : "rounded-lg"
                              }`}
                            >
                              <Trash2 size={16} />
                              Delete Chat
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Start Group Chat Button */}
        <div className="p-4 border-t border-gray-200 bg-white">
          <Button
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 transition-all duration-200"
            onClick={handleOpenGroupModal}
          >
            <span className="mr-2">+</span> Start Group Chat
          </Button>
        </div>
      </aside>
    </>
  );
};

export default ConversationSidebar;
