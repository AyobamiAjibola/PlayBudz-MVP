import { api } from "@/api/axios";
import { useQuery } from "@tanstack/react-query";

type ParamsType = {
    page?: number;
    limit?: number;
    search?: string;
    type?: 'ALL' | 'DIRECT' | 'GROUP'
}

export const useGetUserConversations = ({
    page = 1,
    limit = 10,
    search,
    type='ALL'
}: ParamsType) => {
    const query = useQuery({
        queryKey: [
            "user-conversations",
            { page, limit, search, type },
        ],

        queryFn: async () => {
        const response = await api.get(`chat/get-user-conversations`, {
            params: {
                page,
                limit,
                search,
                type
            },
        });

        return response.data;
        },

        staleTime: 0,
        refetchOnMount: "always",
    });

    return {
        conversations: query.data?.data ?? [],
        pagination: query.data?.pagination,
        isLoading: query.isLoading,
        isFetching: query.isFetching,
        isError: query.isError,
        error: query.error,
        refetch: query.refetch,
    };
}

import { useCallback, useEffect, useState } from "react";

export const _useGetUserConversations = ({
  page = 1,
  limit = 10,
  search,
  type = "ALL",
}: ParamsType) => {
  const [conversations, setConversations] = useState<any[]>([]);
  const [pagination, setPagination] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const fetchConversations = useCallback(async () => {
    setIsFetching(true);
    setError(null);

    try {
      const response = await api.get(
        "chat/get-user-conversations",
        {
          params: {
            page,
            limit,
            search,
            type,
          },
        }
      );

      setConversations(response.data?.data ?? []);
      setPagination(response.data?.pagination);
    } catch (err) {
      setError(err);
    } finally {
      setIsLoading(false);
      setIsFetching(false);
    }
  }, [page, limit, search, type]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  return {
    conversations,
    pagination,
    isLoading,
    isFetching,
    isError: error !== null,
    error,
    refetch: fetchConversations,
  };
};