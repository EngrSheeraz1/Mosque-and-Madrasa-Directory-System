/**
 * Shared API primitives that mirror the backend response envelope (§6 of PLAN.md):
 *   success -> { data, meta? }
 *   error   -> { message, errors? }
 *
 * These are provisional until the backend contracts are frozen (§18) and are
 * intentionally generic so features do not re-invent response shapes.
 */

export interface ApiSuccess<T> {
  data: T
  meta?: PaginationMeta
}

export interface ApiError {
  message: string
  errors?: Record<string, string[]>
}

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface Paginated<T> {
  data: T[]
  meta: PaginationMeta
}
