import { useMutation, useQueryClient } from '@tanstack/react-query'
import { adminGalleryQueryKeys } from '../../../shared/constants/queryKeys'
import { uploadGalleryImages } from '../api/gallery.api'
import type { UploadGalleryParams } from '../types/galleryUpload'

/**
 * Upload a batch of gallery images (all-or-nothing). On success invalidate this
 * mosque's gallery query so the new images appear via refetch.
 */
export function useUploadGallery(mosqueId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (params: UploadGalleryParams) => uploadGalleryImages(params),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: adminGalleryQueryKeys.byMosque(mosqueId),
      })
    },
  })
}
