export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
}

export type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T;
  pagination?: PaginationMeta;
};
