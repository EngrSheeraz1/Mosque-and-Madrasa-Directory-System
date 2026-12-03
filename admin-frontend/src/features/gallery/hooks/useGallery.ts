import { useQuery } from '@tanstack/react-query'
import { adminGalleryQueryKeys } from '../../../shared/constants/queryKeys'
import { getMosqueGallery } from '../api/gallery.api'

/**
 * A mosque's gallery (public read). Disabled until a mosque id is present.
 * Retries are off globally, so 400/404 surface immediately for the caller.
 */
export function useGallery(mosqueId: string | undefined) {
  return useQuery({
    queryKey: adminGalleryQueryKeys.byMosque(mosqueId ?? ''),
    queryFn: () => getMosqueGallery(mosqueId as string),
    enabled: Boolean(mosqueId),
  })
}
