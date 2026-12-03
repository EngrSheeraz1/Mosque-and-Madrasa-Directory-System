import { useMutation, useQueryClient } from '@tanstack/react-query'
import { adminGalleryQueryKeys } from '../../../shared/constants/queryKeys'
import { deleteGalleryImage } from '../api/gallery.api'

/**
 * Delete a single gallery image, then invalidate this mosque's gallery query so
 * the removed image drops out via refetch (no optimistic removal — avoids a
 * complicated rollback path if the delete fails).
 */
export function useDeleteGalleryImage(mosqueId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteGalleryImage(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: adminGalleryQueryKeys.byMosque(mosqueId),
      })
    },
  })
}
