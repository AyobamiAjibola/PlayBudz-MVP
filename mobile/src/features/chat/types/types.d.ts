
type ConversationType = 'DIRECT' | 'GROUP'

export interface Conversation {
    id: string;
    name: string | null;
    type: ConversationType;
    createdAt: Date;
    updatedAt: Date;
    imageUrl: string | null;
    directKey: string | null;
}

interface conversations {
  id: string;
  type: ConversationType;
  name: string;
  avatar: string;
  lastMessage: any | null;
  membersCount: number;
  updatedAt: string;
  recipientId: string | null;
  lastMessage: {
    id: string;
    conversationId: string;
    senderId: string;
    content: string;
    createdAt: Date;
    clientMessageId: string;
    senderName: string | null;
  };
  unreadCount: number;
  membersCount: number;
  updatedAt: Date;
}

export interface UserConversation {
  data: Conversation[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
  };
  message: string;
  success: boolean;
}