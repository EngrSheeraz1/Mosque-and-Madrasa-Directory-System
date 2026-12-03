import { useQuery } from '@tanstack/react-query'
import { adminMosqueQueryKeys } from '../../../shared/constants/queryKeys'
import { getMosque } from '../api/mosques.api'

/**
 * A single mosque's detail (view + edit prefill). Disabled until an id is
 * present. Retries are off globally, so 400/404 surface immediately for the
 * caller to branch on (see getApiErrorStatus).
 */
export function useMosque(id: string | undefined) {
  return useQuery({
    queryKey: adminMosqueQueryKeys.detail(id ?? ''),
    queryFn: () => getMosque(id as string),
    enabled: Boolean(id),
  })
}
