import { useQuery } from '@tanstack/react-query'
import { adminQueryKeys } from '../../../shared/constants/queryKeys'
import { getStats } from '../api/stats.api'

/** Dashboard totals via TanStack Query (server state — never in Zustand). */
export function useStats() {
  return useQuery({
    queryKey: adminQueryKeys.stats,
    queryFn: getStats,
  })
}
