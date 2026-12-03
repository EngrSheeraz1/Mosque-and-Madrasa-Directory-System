import { api } from '../../../shared/lib/axios'
import type {
  Mosque,
  MosqueListParams,
  MosqueListResponse,
  MosqueResponse,
} from '../types/mosque'

/**
 * Normalize list params for the wire: `page`/`limit` always present (with
 * defaults), `q`/`city`/`area` trimmed and omitted when empty, `sort` only when
 * given. Used for BOTH the request and the query key so they never diverge.
 */
export function normalizeListParams(
  params: MosqueListParams,
): Record<string, string | number> {
  const query: Record<string, string | number> = {
    page: params.page ?? 1,
    limit: params.limit ?? 12,
  }
  const q = params.q?.trim()
  const city = params.city?.trim()
  const area = params.area?.trim()
  if (q) query.q = q
  if (city) query.city = city
  if (area) query.area = area
  if (params.sort) query.sort = params.sort
  return query
}

/** `GET /api/mosques` — paginated list with optional search/filter/sort. */
export async function getMosques(
  params: MosqueListParams,
): Promise<MosqueListResponse> {
  const { data } = await api.get<MosqueListResponse>('/mosques', {
    params: normalizeListParams(params),
  })
  return data
}

/** `GET /api/mosques/:id` — a single mosque (unwrapped from `{ data }`). */
export async function getMosque(id: string): Promise<Mosque> {
  const { data } = await api.get<MosqueResponse>(`/mosques/${id}`)
  return data.data
}
