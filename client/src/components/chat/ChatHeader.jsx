import useChatStore from "@/stores/useChatStore";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Info,
  MessageCircle,
  MoreVerticalIcon,
  Users,
  Edit2,
  X,
  Search,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { getOnlineStatus } from "@/utils/userUtils";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import useUIStore from "@/stores/useUIStore";

const ChatHeader = ({ searchState, setSearchState, totalMatches }) => {
  const { activeChatUser, onlineUsers, startChatHandler } = useChatStore();
  const { openEditModal } = useUIStore();
  const { userData } = useAuth();
  const onlineStatus = getOnlineStatus(activeChatUser, onlineUsers);
  const [showMembersModal, setShowMembersModal] = useState(false);

  const handleOpenEditGroupName = () => {
    openEditModal(activeChatUser);
  };

  const handleToggleSearch = () => {
    setSearchState({
      ...searchState,
      showSearch: !searchState.showSearch,
      searchTerm: "",
      currentMatchIndex: 0,
    });
  };

  const handleClearSearch = () => {
    setSearchState({
      ...searchState,
      searchTerm: "",
      currentMatchIndex: 0,
    });
  };

  const handleCloseSearch = () => {
    setSearchState({
      searchTerm: "",
      showSearch: false,
      currentMatchIndex: 0,
    });
  };

  const handlePreviousMatch = () => {
    const newIndex =
      searchState.currentMatchIndex === 0
        ? totalMatches - 1
        : searchState.currentMatchIndex - 1;
    setSearchState({ ...searchState, currentMatchIndex: newIndex });
    window.dispatchEvent(
      new CustomEvent("scrollToMatch", { detail: newIndex }),
    );
  };

  const handleNextMatch = () => {
    const newIndex =
      searchState.currentMatchIndex === totalMatches - 1
        ? 0
        : searchState.currentMatchIndex + 1;
    setSearchState({ ...searchState, currentMatchIndex: newIndex });
    window.dispatchEvent(
      new CustomEvent("scrollToMatch", { detail: newIndex }),
    );
  };

  const handleOpenMembersModal = () => setShowMembersModal(true);
  const handleCloseMembersModal = () => setShowMembersModal(false);

  const handleSearchChange = (event) => {
    setSearchState({
      ...searchState,
      searchTerm: event.target.value,
      currentMatchIndex: 0,
    });
  };

  // start a direct chat with a member and close modal
  const handleMemberChatClick = async (e, member) => {
    e.stopPropagation();
    try {
      await startChatHandler(userData, member);
      setShowMembersModal(false);
    } catch (err) {
      console.error("Failed to open chat with member:", err);
    }
  };

  return (
    <>
      <div className="chat-header border-b border-gray-200 dark:border-gray-700 p-3 bg-white backdrop-blur-sm">
        <div className="flex items-center justify-between">
          {/* Left Section - User Info */}
          <div className="flex items-center space-x-3 min-w-0">
            {/* Avatar */}
            <div className="relative">
              <div className="theme-avatar w-10 h-10 rounded-full flex items-center justify-center font-medium">
                {activeChatUser?.name
                  ?.split(" ")
                  .map((word) => word[0])
                  .join("")
                  .substring(0, 3)
                  .toUpperCase() || "U"}
              </div>
            </div>

            {/* User Details */}
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <h1 className="font-bold text-lg truncate max-w-[180px]">
                  {activeChatUser?.name || "User"}
                </h1>

                {activeChatUser?.type?.includes("group") && (
                  <span className="bg-blue-500 text-white text-xs px-2 py-0.5 rounded-full font-medium">
                    Group
                  </span>
                )}
              </div>

              <div className="flex items-center mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                <span
                  className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                    onlineStatus === "green"
                      ? "bg-green-500"
                      : onlineStatus === "blue"
                        ? "bg-blue-500"
                        : "bg-gray-500"
                  }`}
                ></span>
                {onlineStatus === "green"
                  ? "Online"
                  : onlineStatus === "blue"
                    ? "Someone is Online"
                    : "Offline"}
              </div>
            </div>
          </div>

          {/* Right Section - Action Buttons */}
          <div className="flex items-center space-x-2">
            <button
              onClick={handleToggleSearch}
              className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              <Search className="h-4 w-4 text-gray-600 dark:text-gray-300" />
            </button>
            {/* Group Options Dropdown */}
            {activeChatUser?.type?.includes("group") && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                    <MoreVerticalIcon className="h-4 w-4 text-gray-600 dark:text-gray-300" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-56 rounded-xl border border-gray-100 bg-white/90 backdrop-blur-sm shadow-lg p-2"
                >
                  {/* Group Members Option */}
                  <div
                    onClick={handleOpenMembersModal}
                    className="flex items-center p-3 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                  >
                    <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 mr-3">
                      <Users className="h-4 w-4" />
                    </div>
                    <span className="text-sm font-medium text-gray-700">
                      View Group Members
                    </span>
                  </div>

                  {/* Edit Group Name Option */}
                  <DropdownMenuItem
                    onSelect={handleOpenEditGroupName}
                    className="flex items-center p-3 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                  >
                    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 mr-3">
                      <Edit2 className="h-4 w-4" />
                    </div>
                    <span className="text-sm font-medium text-gray-700">
                      Edit Group Name
                    </span>
                  </DropdownMenuItem>

                  {/* Divider */}
                  <div className="my-1 h-px bg-gray-100" />

                  {/* Group ID */}
                  <div className="flex items-center p-3 rounded-lg hover:bg-gray-50 cursor-default">
                    <div className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-400 mr-3">
                      <Info className="h-4 w-4" />
                    </div>
                    <span className="text-xs text-gray-500">
                      Group ID: {activeChatUser?.id}
                    </span>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </div>

      {/* Search Bar */}
      {searchState.showSearch && (
        <div className="chat-search-row border-b border-gray-200 dark:border-gray-700 p-3 bg-white/80 backdrop-blur-sm flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <input
              type="text"
              placeholder="Search messages..."
              value={searchState.searchTerm}
              onChange={handleSearchChange}
              className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
            {searchState.searchTerm && (
              <button
                type="button"
                className="clear-search-button absolute right-2 top-1/2 -translate-y-1/2"
                onClick={handleClearSearch}
                aria-label="Clear message search"
                title="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {searchState.searchTerm && totalMatches > 0 && (
            <span className="text-sm font-medium text-gray-600 min-w-fit">
              {searchState.currentMatchIndex + 1} of {totalMatches}
            </span>
          )}

          {searchState.searchTerm && totalMatches > 0 && (
            <>
              <button
                onClick={handlePreviousMatch}
                className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
                title="Previous match"
              >
                <ChevronUp size={18} className="text-gray-600" />
              </button>

              <button
                onClick={handleNextMatch}
                className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
                title="Next match"
              >
                <ChevronDown size={18} className="text-gray-600" />
              </button>
            </>
          )}

          <button
            onClick={handleCloseSearch}
            className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <X size={18} className="text-gray-600" />
          </button>
        </div>
      )}

      {/* View Group Members Modal */}
      {showMembersModal && (
        <div
          className="app-modal-backdrop fixed inset-0 backdrop-blur-sm bg-black/30 flex items-center justify-center z-50"
          onClick={handleCloseMembersModal}
        >
          <div
            className="app-dialog app-dialog--members bg-white w-[calc(100vw-2rem)] max-w-[22rem] rounded-2xl shadow-2xl p-6 max-h-96 overflow-y-auto transform transition-all"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="app-dialog__header flex items-center justify-between mb-6">
              <h2 className="app-dialog__title text-2xl font-bold text-gray-900">
                Group Members
              </h2>
              <button
                onClick={handleCloseMembersModal}
                className="app-dialog__close p-1 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X size={20} className="text-gray-500" />
              </button>
            </div>

            {/* Members List */}
            <div className="space-y-3">
              {activeChatUser?.members && activeChatUser.members.length > 0 ? (
                activeChatUser.members.map((member, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
                  >
                    <div className="theme-avatar w-10 h-10 rounded-full flex items-center justify-center font-medium text-sm">
                      {member?.username?.charAt(0)?.toUpperCase() || "?"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 truncate">
                        {member?.username || "Unknown"}
                      </p>
                      <p className="text-xs text-gray-500">Member</p>
                    </div>
                    {member?._id !== userData?._id && (
                      <button
                        onClick={(e) => handleMemberChatClick(e, member)}
                        className="p-2 rounded-full hover:bg-gray-100 hover:text-blue-600 transition-colors cursor-pointer"
                        title="Chat"
                      >
                        <MessageCircle className="h-5 w-5 text-gray-600 hover:text-blue-600" />
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-center text-gray-500 py-4">No members</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ChatHeader;
