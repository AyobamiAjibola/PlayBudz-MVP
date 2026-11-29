import { api } from "@/api/axios";
import { useMutation } from "@tanstack/react-query";

export const useStartConversation = () => {
    const mutation = useMutation({
        mutationFn: async (recipientId: string) => {
            const response = await api.post("/chat/direct/conversation", {
                recipientId,
            });
            
            return response.data.data;
        },
    });

    return {
        startConversation: mutation.mutate,
        startConversationAsync: mutation.mutateAsync,
        isLoading: mutation.isPending,
        isError: mutation.isError,
        error: mutation.error,
        data: mutation.data,
    };
}