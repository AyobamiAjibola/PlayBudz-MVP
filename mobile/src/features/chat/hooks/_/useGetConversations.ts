
import {
  fetchConversations,
  getCachedConversations,
  getConversationKey,
  type ConversationParams,
  type ConversationResponse,
  type ConversationType,
} from "./conversation-cache";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

type ParamsType = {
  page?: number;
  limit?: number;
  search?: string;
  type?: ConversationType;
};

export const useGetUserConversations = ({
  page = 1,
  limit = 10,
  search,
  type = "ALL",
}: ParamsType) => {
  const params: ConversationParams = {
    page,
    limit,
    search,
    type,
  };

  const key = getConversationKey(params);

  const [result, setResult] =
    useState<ConversationResponse | null>(null);

  const [resultKey, setResultKey] =
    useState<string | null>(null);

  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const requestId = useRef(0);

  const loadConversations = useCallback(
    async (forceRefresh = false) => {
      const currentRequest = ++requestId.current;

      const cached = !forceRefresh
        ? getCachedConversations(key)
        : null;

      if (cached) {
        setResult(cached);
        setResultKey(key);
        setIsFetching(false);
        setError(null);
        return;
      }

      setIsFetching(true);
      setError(null);

      try {
        const data = await fetchConversations(
          { page, limit, search, type },
          forceRefresh
        );

        if (currentRequest !== requestId.current) {
          return;
        }

        setResult(data);
        setResultKey(key);
      } catch (err) {
        if (currentRequest !== requestId.current) {
          return;
        }

        setError(err);
      } finally {
        if (currentRequest === requestId.current) {
          setIsFetching(false);
        }
      }
    },
    [key, page, limit, search, type]
  );

  useEffect(() => {
    loadConversations();

    return () => {
      requestId.current++;
    };
  }, [loadConversations]);

  const cached = getCachedConversations(key);

  const currentResult =
    resultKey === key ? result : cached;

  return {
    conversations: currentResult?.data ?? [],
    pagination: currentResult?.pagination,
    isLoading: !currentResult && isFetching,
    isFetching,
    isError: error !== null,
    error,
    refetch: () => loadConversations(true),
  };
};
