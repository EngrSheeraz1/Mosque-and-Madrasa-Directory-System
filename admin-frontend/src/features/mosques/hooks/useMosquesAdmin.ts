import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { adminMosqueQueryKeys } from '../../../shared/constants/queryKeys'
import { getMosques } from '../api/mosques.api'
import type { GetMosquesParams } from '../api/mosques.api'

/**
 * Paginated admin mosque list. Keeps the previous page's data visible while the
 * next page loads (no flash to empty), keyed by the exact filter params.
 */
export function useMosquesAdmin(params: GetMosquesParams) {
  return useQuery({
    queryKey: adminMosqueQueryKeys.list(params),
    queryFn: () => getMosques(params),
    placeholderData: keepPreviousData,
  })
}
