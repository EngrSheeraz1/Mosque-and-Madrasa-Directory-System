import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  adminMosqueQueryKeys,
  adminQueryKeys,
} from '../../../shared/constants/queryKeys'
import { updateMosque } from '../api/mosques.api'
import type { MosqueFormValues } from '../types/mosqueForm'

/**
 * Update a mosque (multipart PUT). On success invalidate:
 *  - every mosque-list variant (name/city/madrasa flag may have changed),
 *  - this mosque's detail entry (so the view never shows stale data),
 *  - dashboard stats (city/madrasa totals can shift on edit).
 */
export function useUpdateMosque(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (values: MosqueFormValues) => updateMosque(id, values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminMosqueQueryKeys.all })
      queryClient.invalidateQueries({
        queryKey: adminMosqueQueryKeys.detail(id),
      })
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.stats })
    },
  })
}
