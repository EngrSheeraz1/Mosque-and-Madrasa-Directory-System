import { useQuery } from '@tanstack/react-query'
import { getMosqueGallery } from '../api/gallery.api'

/**
 * Gallery images for a mosque. Disabled until a valid mosque id exists, so it
 * never fires without one.
 */
export function useGallery(mosqueId: string | undefined) {
  return useQuery({
    queryKey: ['gallery', mosqueId],
    queryFn: () => getMosqueGallery(mosqueId as string),
    enabled: Boolean(mosqueId),
  })
}
