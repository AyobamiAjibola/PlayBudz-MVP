import { api } from "@/api/axios";

export interface ConversationMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  createdAt: string;
  sender: {
    id: string;
    fullName: string;
    image: string | null;
  };
}

export interface ConversationMessagesResponse {
  success: boolean;
  message: string;
  data: ConversationMessage[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
  };
}

export const getConversationMessages = async (
  conversationId: string,
  page = 1,
  limit = 30
): Promise<ConversationMessagesResponse> => {
  const response = await api.get<ConversationMessagesResponse>(
    `/chat/conversations/${conversationId}/messages`,
    {
      params: { page, limit },
    }
  );

  return response.data;
};