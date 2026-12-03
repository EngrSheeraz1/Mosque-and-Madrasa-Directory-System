import { api } from '../../../shared/lib/axios'
import type { ApiSuccess, Paginated } from '../../../shared/types/api'
import type { AdminMosque } from '../types/mosque'
import type { MosqueFormValues } from '../types/mosqueForm'

/** Admin mosque list/delete endpoints, relative to VITE_API_URL. */
const ENDPOINT = '/mosques'

/** Fixed admin list page size (§9.2 default is 12). */
export const ADMIN_LIST_PAGE_SIZE = 12

export interface GetMosquesParams {
  page: number
  q?: string
  city?: string
  area?: string
}

export async function getMosques(
  params: GetMosquesParams,
): Promise<Paginated<AdminMosque>> {
  // Only forward filter params that are actually set, so the request query
  // stays clean (no empty `q=`/`city=`/`area=`).
  const query: Record<string, string | number> = {
    page: params.page,
    limit: ADMIN_LIST_PAGE_SIZE,
    sort: 'latest',
  }
  if (params.q) query.q = params.q
  if (params.city) query.city = params.city
  if (params.area) query.area = params.area

  const res = await api.get<Paginated<AdminMosque>>(ENDPOINT, { params: query })
  return res.data
}

/** DELETE /mosques/:id — protected. Body is `{ data: { success } }`; unused. */
export async function deleteMosque(id: string): Promise<void> {
  await api.delete(`${ENDPOINT}/${id}`)
}

/** GET /mosques/:id — single mosque detail (view/edit prefill). */
export async function getMosque(id: string): Promise<AdminMosque> {
  const res = await api.get<ApiSuccess<AdminMosque>>(`${ENDPOINT}/${id}`)
  return res.data.data
}

/**
 * Single source of truth for the multipart body (POST create / PUT update).
 * Appends fields EXACTLY per §6 of the frozen contract:
 *  - `hasMadrasa` serialized as the string "true"/"false"
 *  - `description` only when non-empty
 *  - `madrasaName` only when `hasMadrasa` is true
 *  - `latitude`/`longitude` as numeric strings
 *  - `prayerTimings` as one JSON string
 *  - `image` only when a NEW File was selected (so edit keeps the current image)
 *
 * The multipart `Content-Type`/boundary is intentionally NOT set — Axios/browser
 * set it from the FormData instance.
 */
export function buildMosqueFormData(values: MosqueFormValues): FormData {
  const form = new FormData()
  form.append('mosqueName', values.mosqueName)
  form.append('imamName', values.imamName)
  form.append('address', values.address)
  form.append('city', values.city)
  form.append('area', values.area)
  form.append('contactNumber', values.contactNumber)

  const description = values.description?.trim()
  if (description) form.append('description', description)

  form.append('hasMadrasa', values.hasMadrasa ? 'true' : 'false')

  const madrasaName = values.madrasaName?.trim()
  if (values.hasMadrasa && madrasaName) form.append('madrasaName', madrasaName)

  form.append('latitude', String(values.latitude))
  form.append('longitude', String(values.longitude))

  form.append(
    'prayerTimings',
    JSON.stringify({
      fajr: values.prayerTimings.fajr,
      zuhr: values.prayerTimings.zuhr,
      asr: values.prayerTimings.asr,
      maghrib: values.prayerTimings.maghrib,
      isha: values.prayerTimings.isha,
      jumuah: values.prayerTimings.jumuah,
    }),
  )

  if (values.image instanceof File) form.append('image', values.image)

  return form
}

/** POST /mosques — multipart create. Returns the created mosque (HTTP 201). */
export async function createMosque(
  values: MosqueFormValues,
): Promise<AdminMosque> {
  const res = await api.post<ApiSuccess<AdminMosque>>(
    ENDPOINT,
    buildMosqueFormData(values),
  )
  return res.data.data
}

/** PUT /mosques/:id — multipart full-form replacement. Returns the updated mosque. */
export async function updateMosque(
  id: string,
  values: MosqueFormValues,
): Promise<AdminMosque> {
  const res = await api.put<ApiSuccess<AdminMosque>>(
    `${ENDPOINT}/${id}`,
    buildMosqueFormData(values),
  )
  return res.data.data
}
