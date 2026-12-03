import type { Mosque } from '../../mosques'

/**
 * A mosque returned by the nearby endpoint: the public `Mosque` contract plus
 * the backend-computed distances. Distances are ALWAYS taken from the backend —
 * the frontend never recomputes geospatial distance.
 */
export type NearbyMosque = Mosque & {
  distanceMeters: number
  distanceKm: number
}

/** `GET /api/mosques/nearby` response envelope. */
export interface NearbyResponse {
  data: NearbyMosque[]
}

/** Browser coordinates, in the Geolocation API's own naming. */
export interface Coordinates {
  latitude: number
  longitude: number
}

/**
 * Inputs to the nearby API. `longitude`/`latitude` are mapped to the backend's
 * `lng`/`lat` query params in the API layer (never swapped).
 */
export interface NearbyParams {
  longitude: number
  latitude: number
  maxDistance?: number
  limit?: number
}
