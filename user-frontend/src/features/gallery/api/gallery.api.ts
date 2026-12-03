import { api } from '../../../shared/lib/axios'
import type { GalleryImage, GalleryResponse } from '../types/gallery'

/**
 * `GET /api/mosques/:id/gallery` — images for a mosque, in API order.
 * An existing mosque with no images returns `[]`; a missing mosque 404s.
 */
export async function getMosqueGallery(
  mosqueId: string,
): Promise<GalleryImage[]> {
  const { data } = await api.get<GalleryResponse>(
    `/mosques/${mosqueId}/gallery`,
  )
  return data.data
}
