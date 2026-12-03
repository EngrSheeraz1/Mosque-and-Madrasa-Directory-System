/**
 * Shared API primitives that mirror the backend response envelope
 * (see PLAN.md §6: success → `{ data, meta? }`; error → `{ message, errors? }`).
 *
 * These are foundation types only — feature-specific entity types (Mosque,
 * Gallery, …) live inside their own features and are added in later phases.
 */

/** Pagination metadata returned alongside list endpoints. */
export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

/** Standard success envelope for a paginated list. */
export interface Paginated<T> {
  data: T[]
  meta: PaginationMeta
}

/** Standard error envelope: a message plus optional per-field errors. */
export interface ApiError {
  message: string
  errors?: Record<string, string[]>
}
