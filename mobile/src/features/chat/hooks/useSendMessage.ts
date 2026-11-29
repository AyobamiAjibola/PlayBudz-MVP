
import { useCallback, useState } from "react";
import { socket } from "@/features/chat/services/socket";
import * as Crypto from "expo-crypto";

type SendMessageResponse = {
  success: boolean;
  message?: string;
  data?: {
    id: string;
    conversationId: string;
    senderId: string;
    content: string;
    createdAt: string;
  };
};

export const useSendMessage = (conversationId: string) => {
  const [isSending, setIsSending] = useState(false);

  const sendMessage = useCallback(
    async (content: string) => {
      const trimmedContent = content.trim();

      if (!trimmedContent) {
        return null;
      }

      if (!socket.connected) {
        throw new Error("Chat is disconnected. Please try again.");
      }

      const clientMessageId = Crypto.randomUUID();

      setIsSending(true);

      try {
        const response = await new Promise<SendMessageResponse>(
          (resolve, reject) => {
            socket.timeout(10000).emit(
              "message:send",
              {
                conversationId,
                content: trimmedContent,
                clientMessageId,
              },
              (
                error: Error | null,
                response: SendMessageResponse
              ) => {
                if (error) {
                  reject(error);
                  return;
                }

                if (!response?.success) {
                  reject(
                    new Error(
                      response?.message ?? "Failed to send message"
                    )
                  );
                  return;
                }

                resolve(response);
              }
            );
          }
        );

        return response.data ?? null;
      } finally {
        setIsSending(false);
      }
    },
    [conversationId]
  );

  return {
    sendMessage,
    isSending,
  };
};
