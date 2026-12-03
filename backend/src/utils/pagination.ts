export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** Offset for a `.skip()` given a 1-based page and page size. */
export function paginationSkip(page: number, limit: number): number {
  return (page - 1) * limit;
}

/** Build the standard pagination `meta` block for list responses. */
export function buildPaginationMeta(page: number, limit: number, total: number): PaginationMeta {
  return {
    page,
    limit,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / limit),
  };
}
