import { useInfiniteQuery } from "@tanstack/react-query";
import { getConversationMessages } from "../services/chat.service";

export const useGetConversationMessages = (
  conversationId: string
) => {
  return useInfiniteQuery({
    queryKey: ["conversation-messages", conversationId],

    initialPageParam: 1,

    queryFn: ({ pageParam }) =>
      getConversationMessages(
        conversationId,
        pageParam,
        30
      ),

    getNextPageParam: (lastPage) => {
      if (!lastPage.pagination.hasNextPage) {
        return undefined;
      }

      return lastPage.pagination.page + 1;
    },

    enabled: Boolean(conversationId),
  });
};