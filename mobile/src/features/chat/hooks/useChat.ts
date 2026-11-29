
import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";

import { socket } from "@/features/chat/services/socket";
import { ConversationMessage } from "@/features/chat/services/chat.service";

export const useChat = (conversationId: string) => {
  const [isJoined, setIsJoined] = useState(false);
  const queryClient = useQueryClient();

  useFocusEffect(
    useCallback(() => {
      if (!conversationId) return;

      let active = true;

      const joinConversation = () => {
        setIsJoined(false);

        console.log("Joining conversation:", conversationId);

        socket.timeout(10000).emit(
          "conversation:join",
          { conversationId },
          (
            error: Error | null,
            response: {
              success: boolean;
              conversationId?: string;
              message?: string;
            }
          ) => {
            if (!active) return;

            if (error) {
              console.error("Join timeout:", error.message);
              return;
            }

            if (!response?.success) {
              console.error("Join rejected:", response?.message);
              return;
            }

            console.log("Joined:", response.conversationId);
            setIsJoined(true);

            // Refresh messages after joining or reconnecting
            // to recover anything missed while disconnected.
            queryClient.invalidateQueries({
              queryKey: [
                "conversation-messages",
                conversationId,
              ],
            });
          }
        );
      };

      const onDisconnect = () => {
        setIsJoined(false);
      };

      // Listen for incoming messages
      const handleNewMessage = (
        message: ConversationMessage
      ) => {
        // Ignore messages from other conversations
        if (message.conversationId !== conversationId) {
          return;
        }

        console.log("New message received:", message);

        // Refresh the current conversation's messages
        queryClient.invalidateQueries({
          queryKey: [
            "conversation-messages",
            conversationId,
          ],
        });
      };

      // Socket.IO listeners
      socket.on("connect", joinConversation);
      socket.on("disconnect", onDisconnect);
      socket.on("message:new", handleNewMessage);

      // Join immediately if socket is already connected
      if (socket.connected) {
        joinConversation();
      }

      return () => {
        active = false;

        socket.off("connect", joinConversation);
        socket.off("disconnect", onDisconnect);
        socket.off("message:new", handleNewMessage);

        setIsJoined(false);

        // Leave the conversation room
        if (socket.connected) {
          socket.emit("conversation:leave", {
            conversationId,
          });
        }
      };
    }, [conversationId, queryClient])
  );

  return { isJoined };
};
