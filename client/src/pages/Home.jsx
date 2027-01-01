// pages/Home.js
import React, { useEffect } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import useChatStore from "@/stores/useChatStore";
import Navbar from "@/components/Navbar";
import ConversationSidebar from "@/components/ConversationSidebar";
import ChatArea from "@/components/ChatArea";
import GroupCreationModal from "@/components/GroupCreationModal";
import GlobalModals from "@/components/GlobalModals";
import { useAuth } from "@/context/AuthContext";

const Home = () => {
  const { userData } = useAuth();
  const userId = userData?.userId;
  const username = userData?.username;
  const {
    connectSocket,
    disconnectSocket,
    initializeChats,
    setupSocketListeners,
    cleanupSocket,
  } = useChatStore();

  useEffect(() => {
    if (userId) {
      connectSocket({ userId, username });
      setupSocketListeners();
      initializeChats().catch((error) => {
        console.error("Failed to initialize chats:", error);
      });
    }

    return () => {
      cleanupSocket();
      disconnectSocket();
    };
  }, [
    userId,
    username,
    connectSocket,
    setupSocketListeners,
    initializeChats,
    cleanupSocket,
    disconnectSocket,
  ]);

  return (
    <TooltipProvider>
      <div className="app-shell flex h-dvh flex-col overflow-hidden bg-background text-foreground">
        <Navbar />

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <ConversationSidebar />
          <ChatArea />
        </div>
        <GroupCreationModal />
        <GlobalModals />
      </div>
    </TooltipProvider>
  );
};

export default Home;
