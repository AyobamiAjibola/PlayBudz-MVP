
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { socket } from "@/features/chat/services/socket";

export function useConversationUpdates() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const onConversationUpdated = (data: {
      conversationId: string;
    }) => {
      console.log(
        "Conversation updated:",
        data.conversationId
      );

      queryClient.invalidateQueries({
        queryKey: ["user-conversations"],
      });
    };

    socket.on(
      "conversation:updated",
      onConversationUpdated
    );

    return () => {
      socket.off(
        "conversation:updated",
        onConversationUpdated
      );
    };
  }, [queryClient]);
}
