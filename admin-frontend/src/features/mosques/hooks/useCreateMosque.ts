import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  adminMosqueQueryKeys,
  adminQueryKeys,
} from '../../../shared/constants/queryKeys'
import { createMosque } from '../api/mosques.api'
import type { MosqueFormValues } from '../types/mosqueForm'

/**
 * Create a mosque (multipart POST). On success invalidate every mosque-list
 * variant and the dashboard stats so counts/lists reflect the new record.
 */
export function useCreateMosque() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (values: MosqueFormValues) => createMosque(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminMosqueQueryKeys.all })
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.stats })
    },
  })
}
