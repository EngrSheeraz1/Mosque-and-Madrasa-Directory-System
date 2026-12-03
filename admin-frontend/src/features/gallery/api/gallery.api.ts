import { api } from '../../../shared/lib/axios'
import type { ApiSuccess } from '../../../shared/types/api'
import type { GalleryImage } from '../types/gallery'
import type { UploadGalleryParams } from '../types/galleryUpload'

/**
 * GET /mosques/:id/gallery — PUBLIC read. Returns images in the backend's
 * deterministic order (createdAt asc, then _id asc); an existing mosque with no
 * gallery yields `[]`.
 */
export async function getMosqueGallery(
  mosqueId: string,
): Promise<GalleryImage[]> {
  const res = await api.get<ApiSuccess<GalleryImage[]>>(
    `/mosques/${mosqueId}/gallery`,
  )
  return res.data.data
}

/**
 * Build the multipart body for a batch upload (§5).
 *
 *  - `mosqueId` once
 *  - every file under the repeated field name `images`, in selected order
 *  - `captions` as a JSON-stringified array aligned by index (captions[i] ↔
 *    images[i]); each caption is trimmed and an empty/whitespace caption becomes
 *    `null`.
 *
 * Chosen caption behavior (documented): the captions array is the SAME length as
 * the files (index-aligned, `null` for empty) and is appended ONLY when at least
 * one caption is non-empty; when every caption is empty the field is omitted
 * entirely (the backend treats missing captions as "all absent"). This never
 * sends an array longer than the file count.
 *
 * The multipart `Content-Type`/boundary is intentionally NOT set — Axios/browser
 * derive it from the FormData instance.
 */
export function buildGalleryFormData({
  mosqueId,
  items,
}: UploadGalleryParams): FormData {
  const form = new FormData()
  form.append('mosqueId', mosqueId)

  for (const item of items) {
    form.append('images', item.file)
  }

  const captions = items.map((item) => {
    const trimmed = item.caption?.trim()
    return trimmed ? trimmed : null
  })
  if (captions.some((caption) => caption !== null)) {
    form.append('captions', JSON.stringify(captions))
  }

  return form
}

/**
 * POST /gallery — protected, multipart, all-or-nothing. Returns the created
 * gallery records (HTTP 201).
 */
export async function uploadGalleryImages(
  params: UploadGalleryParams,
): Promise<GalleryImage[]> {
  const res = await api.post<ApiSuccess<GalleryImage[]>>(
    '/gallery',
    buildGalleryFormData(params),
  )
  return res.data.data
}

/** DELETE /gallery/:id — protected. Body is `{ data: { success } }`; unused. */
export async function deleteGalleryImage(id: string): Promise<void> {
  await api.delete(`/gallery/${id}`)
}
