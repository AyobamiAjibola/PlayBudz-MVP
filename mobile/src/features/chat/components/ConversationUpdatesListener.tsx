import { useConversationUpdates } from "@/features/chat/hooks/useConversationUpdates";

export function ConversationUpdatesListener() {
  useConversationUpdates();

  return null;
}