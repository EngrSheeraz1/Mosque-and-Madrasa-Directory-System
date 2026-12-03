import { useQuery } from '@tanstack/react-query'
import { getMosque } from '../api/mosques.api'

/**
 * Single mosque details by id. The query stays disabled until a valid route id
 * exists, so it never fires with an undefined id.
 */
export function useMosque(id: string | undefined) {
  return useQuery({
    queryKey: ['mosque', id],
    queryFn: () => getMosque(id as string),
    enabled: Boolean(id),
  })
}
