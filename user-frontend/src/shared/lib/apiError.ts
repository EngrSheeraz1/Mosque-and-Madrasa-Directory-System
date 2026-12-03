import axios from 'axios'
import type { ApiError } from '../types/api'

export interface ParsedApiError {
  /** HTTP status code, when the failure was an HTTP response. */
  status?: number
  /** Human-readable message, preferring the backend `{ message }` envelope. */
  message: string
}

/**
 * Normalize any thrown value (Axios error, backend `{ message }` envelope, or a
 * plain Error) into a consistent `{ status, message }` shape for `ErrorState`
 * and route-level not-found / invalid-link handling.
 */
export function parseApiError(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): ParsedApiError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status
    const data = error.response?.data as Partial<ApiError> | undefined
    return { status, message: data?.message ?? error.message ?? fallback }
  }
  if (error instanceof Error) {
    return { message: error.message || fallback }
  }
  return { message: fallback }
}
