import React, {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Textarea } from "../ui/textarea";
import { Smile, SendHorizontal } from "lucide-react";
import useChatStore from "@/stores/useChatStore";
import { useAuth } from "@/context/AuthContext";
import { Button } from "../ui/button";

const EmojiPicker = lazy(() => import("emoji-picker-react"));

const MessageInput = ({ messagesEndRef }) => {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const emojiRef = useRef(null);
  const messageInputRef = useRef(null);
  const { userData } = useAuth();

  const { messages, isTyping, message, setMessage, sendMessageHandler } =
    useChatStore();

  useLayoutEffect(() => {
    const textarea = messageInputRef.current;
    if (!textarea) return;

    const maxHeight = 200;
    textarea.style.height = "auto";
    const contentHeight = textarea.scrollHeight;
    textarea.style.height = `${Math.min(contentHeight, maxHeight)}px`;
    textarea.style.overflowY = contentHeight > maxHeight ? "auto" : "hidden";
  }, [message]);

  const handleWriteMessage = (e) => {
    setMessage(e.target.value);
  };

  const handleSend = () => {
    if (message.trim()) {
      sendMessageHandler(userData);
    }
  };

  const onEmojiClick = (emojiObject) => {
    setMessage(message + emojiObject.emoji);
  };

  const handleToggleEmojiPicker = () => {
    setShowEmojiPicker((isOpen) => !isOpen);
  };

  // Scroll to bottom whenever messages change or someone starts typing
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping, messagesEndRef]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (emojiRef.current && !emojiRef.current.contains(event.target)) {
        setShowEmojiPicker(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="composer border-t p-4 bg-card/70 relative">
      {showEmojiPicker && (
        <Suspense fallback={null}>
          <div
            ref={emojiRef}
            className="absolute bottom-20 left-4 z-50 shadow-xl rounded-xl"
          >
            <EmojiPicker
              onEmojiClick={onEmojiClick}
              theme="auto"
              searchDisabled={false}
              width={300}
              height={400}
            />
          </div>
        </Suspense>
      )}
      <div className="flex items-end space-x-2 max-w-3xl mx-auto">
        <Button
          variant="ghost"
          className={`emoji-button h-11 w-11 rounded-full cursor-pointer ${
            showEmojiPicker ? "is-active" : ""
          }`}
          onClick={handleToggleEmojiPicker}
        >
          <Smile className="h-8 w-8" />
        </Button>
        <div className="flex-1 min-w-0">
          <Textarea
            ref={messageInputRef}
            rows={1}
            placeholder="Type your message..."
            className="min-h-[44px] bg-background/80 max-h-[200px] resize-none"
            value={message}
            onChange={handleWriteMessage}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (!e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }
            }}
          />
        </div>

        <Button
          size="icon"
          className="send-button bg-black/80 text-white rounded-full w-11 h-11 cursor-pointer hover:bg-black"
          onClick={handleSend}
        >
          <SendHorizontal className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
};

export default MessageInput;
