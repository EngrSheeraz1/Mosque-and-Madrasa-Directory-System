import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getMosques, normalizeListParams } from '../api/mosques.api'
import type { MosqueListParams } from '../types/mosque'

/** Number of latest mosques shown on the Home page. */
export const LATEST_MOSQUES_LIMIT = 8

/**
 * Paginated/filterable mosque list. The query key uses the SAME normalized
 * params sent on the wire, so identical filters share a cache entry.
 * `keepPreviousData` keeps the current page visible while the next one loads.
 */
export function useMosques(params: MosqueListParams) {
  return useQuery({
    queryKey: ['mosques', normalizeListParams(params)],
    queryFn: () => getMosques(params),
    placeholderData: keepPreviousData,
  })
}

/** Latest-added mosques for the Home page: `page=1`, `limit=8`, `sort=latest`. */
export function useLatestMosques() {
  return useMosques({ page: 1, limit: LATEST_MOSQUES_LIMIT, sort: 'latest' })
}
