import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  adminMosqueQueryKeys,
  adminQueryKeys,
} from '../../../shared/constants/queryKeys'
import { deleteMosque } from '../api/mosques.api'

/**
 * Delete a mosque, then invalidate every mosque-list variant AND the dashboard
 * stats so counts stay accurate. The row is removed by refetch (no optimistic
 * mutation — avoids an incorrect rollback path).
 */
export function useDeleteMosque() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteMosque(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminMosqueQueryKeys.all })
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.stats })
    },
  })
}
