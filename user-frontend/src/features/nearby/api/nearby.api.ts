import { api } from '../../../shared/lib/axios'
import type { NearbyMosque, NearbyParams, NearbyResponse } from '../types/nearby'

export const NEARBY_DEFAULT_MAX_DISTANCE = 10000
export const NEARBY_MAX_MAX_DISTANCE = 50000
export const NEARBY_LIMIT = 20

/**
 * Build the wire query. `longitude → lng`, `latitude → lat` (never swapped).
 * `maxDistance` is clamped to the backend maximum so we never request beyond it;
 * `limit` defaults to 20.
 */
export function buildNearbyQuery(params: NearbyParams): Record<string, number> {
  const maxDistance = Math.min(
    params.maxDistance ?? NEARBY_DEFAULT_MAX_DISTANCE,
    NEARBY_MAX_MAX_DISTANCE,
  )
  return {
    lng: params.longitude,
    lat: params.latitude,
    maxDistance,
    limit: params.limit ?? NEARBY_LIMIT,
  }
}

/**
 * `GET /api/mosques/nearby` — nearest-first mosques with backend distances.
 * The returned order is preserved as-is (already nearest-first).
 */
export async function getNearbyMosques(
  params: NearbyParams,
): Promise<NearbyMosque[]> {
  const { data } = await api.get<NearbyResponse>('/mosques/nearby', {
    params: buildNearbyQuery(params),
  })
  return data.data
}
