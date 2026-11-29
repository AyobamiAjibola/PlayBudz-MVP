
import { api } from "@/api/axios";

export type ConversationType = "ALL" | "DIRECT" | "GROUP";

export type ConversationParams = {
  page: number;
  limit: number;
  search?: string;
  type: ConversationType;
};

export type ConversationResponse = {
  data: any[];
  pagination?: any;
};

type CacheEntry = {
  data: ConversationResponse;
  expiresAt: number;
};

const CACHE_TTL = 30_000;

const cache = new Map<string, CacheEntry>();

const pendingRequests = new Map<
  string,
  Promise<ConversationResponse>
>();

export const getConversationKey = (
  params: ConversationParams
) => {
  return JSON.stringify([
    params.page,
    params.limit,
    params.search?.trim() ?? "",
    params.type,
  ]);
};

export const getCachedConversations = (
  key: string
): ConversationResponse | null => {
  const entry = cache.get(key);

  if (!entry) return null;

  if (Date.now() >= entry.expiresAt) {
    cache.delete(key);
    return null;
  }

  return entry.data;
};

export const fetchConversations = async (
  params: ConversationParams,
  forceRefresh = false
): Promise<ConversationResponse> => {
  const key = getConversationKey(params);

  if (!forceRefresh) {
    const cached = getCachedConversations(key);

    if (cached) return cached;
  }

  const pending = pendingRequests.get(key);

  if (pending) return pending;

  const request = api
    .get<ConversationResponse>(
      "chat/get-user-conversations",
      { params }
    )
    .then((response) => {
      cache.set(key, {
        data: response.data,
        expiresAt: Date.now() + CACHE_TTL,
      });

      return response.data;
    })
    .finally(() => {
      pendingRequests.delete(key);
    });

  pendingRequests.set(key, request);

  return request;
};

export const invalidateConversationCache = () => {
  cache.clear();
};

export const clearConversationCache = () => {
  cache.clear();
  pendingRequests.clear();
};
