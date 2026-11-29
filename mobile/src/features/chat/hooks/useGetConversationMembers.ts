import { api } from "@/api/axios";
import { useQuery } from "@tanstack/react-query";


export interface ConversationListItem {
  id: string;
  type: "DIRECT" | "GROUP";
  name: string | null;
  avatar: string | null;
  lastMessage: {
    id: string;
    content: string;
    senderId: string;
    createdAt: string;
  } | null;
  membersCount: number;
  updatedAt: string;
}

export interface ConversationMember {
  id: string;
  userId: string;
  conversationId: string;
  role: "ADMIN" | "MEMBER";
  joinedAt: string;
  user: {
    id: string;
    fullName: string;
    image: string | null;
  };
}

export interface Conversation {
  id: string;
  type: "DIRECT" | "GROUP";
  name: string | null;
  imageUrl: string | null;
  members: ConversationMember[];
}

export const useGetConversationMembers = (conversationId?: string) => {
  const query = useQuery({
    queryKey: ["conversation-members", conversationId],
    queryFn: async (): Promise<ConversationMember[]> => {
      const response = await api.get(
        `/chat/conversations/${conversationId}/members`
      );

      return response.data.data;
    },
    enabled: !!conversationId,
    staleTime: 1000 * 60,
  });

  return {
    members: query.data ?? [],
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
};