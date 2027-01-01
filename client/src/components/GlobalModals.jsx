import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Trash2, X, Edit2 } from "lucide-react";
import useUIStore from "@/stores/useUIStore";
import useChatStore from "@/stores/useChatStore";

const MIN_GROUP_NAME_LENGTH = 3;
const MAX_GROUP_NAME_LENGTH = 50;

const GlobalModals = () => {
  const {
    deleteConfirmModal,
    closeDeleteModal,
    messageDeleteConfirmModal,
    closeDeleteMessageModal,
    editGroupModal,
    setEditModalName,
    closeEditModal,
  } = useUIStore();
  const { deleteChatHandler, deleteMessageHandler, editGroupNameHandler } =
    useChatStore();

  const [deletingChatId, setDeletingChatId] = useState(null);
  const [deletingMessageId, setDeletingMessageId] = useState(null);
  const [editingGroupId, setEditingGroupId] = useState(null);
  const groupName = editGroupModal.newName || "";
  const trimmedGroupName = groupName.trim();
  const groupNameError =
    trimmedGroupName.length === 0
      ? "Group name is required."
      : trimmedGroupName.length < MIN_GROUP_NAME_LENGTH
        ? `Use at least ${MIN_GROUP_NAME_LENGTH} characters.`
        : groupName.length > MAX_GROUP_NAME_LENGTH
          ? `Use no more than ${MAX_GROUP_NAME_LENGTH} characters.`
          : "";

  const handleConfirmDelete = async () => {
    try {
      setDeletingChatId(deleteConfirmModal.chatId);
      await deleteChatHandler(deleteConfirmModal.chatId);
      closeDeleteModal();
    } catch (error) {
      console.error("Failed to delete chat:", error);
    } finally {
      setDeletingChatId(null);
    }
  };

  const handleConfirmDeleteMessage = async () => {
    try {
      setDeletingMessageId(messageDeleteConfirmModal.messageId);
      await deleteMessageHandler(messageDeleteConfirmModal.messageId);
      closeDeleteMessageModal();
    } catch (error) {
      console.error("Failed to delete message:", error);
    } finally {
      setDeletingMessageId(null);
    }
  };

  const handleConfirmEditGroupName = async () => {
    if (groupNameError) return;

    try {
      setEditingGroupId(editGroupModal.chatId);
      await editGroupNameHandler(editGroupModal.chatId, trimmedGroupName);
      closeEditModal();
    } catch (error) {
      console.error("Failed to edit group name:", error);
    } finally {
      setEditingGroupId(null);
    }
  };

  const handleCloseDelete = () => {
    closeDeleteModal();
  };

  const handleCloseDeleteMessage = () => {
    closeDeleteMessageModal();
  };

  const handleCloseEdit = () => {
    closeEditModal();
  };

  const handleEditGroupNameChange = (event) => {
    setEditModalName(event.target.value);
  };

  return (
    <>
      {/* Delete Confirmation Modal */}
      {deleteConfirmModal.isOpen && (
        <div
          className="app-modal-backdrop fixed inset-0 backdrop-blur-sm bg-black/30 flex items-center justify-center z-50"
          onClick={handleCloseDelete}
        >
          <div
            className="app-dialog delete-dialog w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-6 shadow-2xl transition-all transform md:max-w-lg md:p-10"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Keep the delete icon, title, and close action on one line. */}
            <div className="app-dialog__header mb-4 flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="delete-dialog__icon flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-100">
                  <Trash2 size={22} className="text-red-600" />
                </div>
                <h2 className="delete-dialog__title whitespace-nowrap text-xl font-bold text-gray-900 md:text-2xl">
                  Delete Chat?
                </h2>
              </div>
              <button
                onClick={handleCloseDelete}
                className="delete-dialog__close shrink-0 rounded-lg p-1 transition-colors hover:bg-gray-100"
              >
                <X size={20} className="text-gray-500" />
              </button>
            </div>

            {/* Content */}
            <p className="delete-dialog__copy text-gray-600 mb-8 leading-relaxed">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-gray-900">
                "{deleteConfirmModal.chatName}"
              </span>
              ?
              <br />
              <span className="text-sm text-gray-500 block mt-2">
                This action cannot be undone.
              </span>
            </p>

            {/* Buttons */}
            <div className="flex gap-3 justify-end">
              <button
                onClick={handleCloseDelete}
                className="delete-dialog__cancel px-6 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={deletingChatId === deleteConfirmModal.chatId}
                className="delete-dialog__confirm px-6 py-2.5 text-white bg-red-600 hover:bg-red-700 rounded-lg font-medium transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {deletingChatId === deleteConfirmModal.chatId && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {messageDeleteConfirmModal.isOpen && (
        <div
          className="app-modal-backdrop fixed inset-0 backdrop-blur-sm bg-black/30 flex items-center justify-center z-50 p-4"
          onClick={handleCloseDeleteMessage}
        >
          <div
            className="app-dialog delete-dialog w-full max-w-md p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="app-dialog__header mb-4 flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="delete-dialog__icon flex h-12 w-12 shrink-0 items-center justify-center">
                  <Trash2 size={22} />
                </div>
                <h2 className="delete-dialog__title text-xl font-bold">
                  Delete message?
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCloseDeleteMessage}
                className="delete-dialog__close shrink-0 rounded-lg p-1 transition-colors"
                aria-label="Close confirmation"
              >
                <X size={20} />
              </button>
            </div>

            <p className="delete-dialog__copy mb-8 leading-relaxed">
              Are you sure you want to delete this message?
              {messageDeleteConfirmModal.messageContent && (
                <span className="mt-2 block max-h-20 overflow-hidden text-sm">
                  “{messageDeleteConfirmModal.messageContent}”
                </span>
              )}
              <span className="mt-2 block text-sm">
                This action cannot be undone.
              </span>
            </p>

            <div className="app-dialog__footer flex justify-end gap-3">
              <button
                type="button"
                onClick={handleCloseDeleteMessage}
                className="delete-dialog__cancel"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteMessage}
                disabled={
                  deletingMessageId === messageDeleteConfirmModal.messageId
                }
                className="delete-dialog__confirm flex items-center gap-2"
              >
                {deletingMessageId === messageDeleteConfirmModal.messageId && (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                )}
                Delete message
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Group Name Modal */}
      {editGroupModal.isOpen && (
        <div
          className="app-modal-backdrop fixed inset-0 backdrop-blur-sm bg-black/30 flex items-center justify-center z-50"
          onClick={handleCloseEdit}
        >
          <div
            className="app-dialog w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-6 shadow-2xl transition-all transform md:max-w-lg md:p-10"
            onClick={(e) => e.stopPropagation()}
          >
            {/* The icon column spans both lines of the heading and description. */}
            <div className="app-dialog__header mb-6 flex items-center gap-3">
              <div className="flex h-14 w-10 shrink-0 items-center justify-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100">
                  <Edit2 size={20} className="text-blue-600" />
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="app-dialog__title whitespace-nowrap text-lg font-bold text-gray-900 sm:text-xl md:text-2xl">
                  Edit Group Name
                </h2>
                <p className="text-sm text-gray-600">
                  Update your group name to something new
                </p>
              </div>
              <button
                onClick={handleCloseEdit}
                className="app-dialog__close shrink-0 self-start rounded-lg p-1 transition-colors hover:bg-gray-100"
              >
                <X size={20} className="text-gray-500" />
              </button>
            </div>

            {/* Input */}
            <input
              type="text"
              value={groupName}
              onChange={handleEditGroupNameChange}
              maxLength={MAX_GROUP_NAME_LENGTH}
              aria-invalid={Boolean(groupNameError)}
              aria-describedby="edit-group-name-validation"
              className={`app-dialog__field w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                groupNameError ? "border-red-500" : "border-gray-300"
              }`}
            />
            <div className="mb-6 mt-1 flex items-start justify-between gap-3 text-xs">
              <p
                id="edit-group-name-validation"
                className={groupNameError ? "text-red-600" : "text-gray-500"}
                aria-live="polite"
              >
                {groupNameError ||
                  `Group name must be ${MIN_GROUP_NAME_LENGTH}-${MAX_GROUP_NAME_LENGTH} characters.`}
              </p>
              <span
                className={`shrink-0 ${
                  groupName.length > MAX_GROUP_NAME_LENGTH
                    ? "text-red-600"
                    : "text-gray-500"
                }`}
                aria-live="polite"
              >
                {groupName.length} / {MAX_GROUP_NAME_LENGTH}
              </span>
            </div>

            {/* Buttons */}
            <div className="app-dialog__footer flex gap-3 justify-end">
              <button
                onClick={handleCloseEdit}
                className="app-dialog__secondary-action px-6 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmEditGroupName}
                disabled={
                  editingGroupId === editGroupModal.chatId ||
                  Boolean(groupNameError)
                }
                className="app-dialog__primary-action px-6 py-2.5 text-white bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {editingGroupId === editGroupModal.chatId ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  "Save"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default GlobalModals;
