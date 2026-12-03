import type { PaginationMeta } from '../../../shared/types/api'

/** A mosque as returned by the public backend (frozen contract, Phase 3/6). */
export interface Mosque {
  _id: string
  mosqueName: string
  imamName: string
  image?: {
    url: string
    publicId: string
  }
  address: string
  city: string
  area: string
  contactNumber: string
  description?: string
  hasMadrasa: boolean
  madrasaName?: string
  prayerTimings: {
    fajr: string
    zuhr: string
    asr: string
    maghrib: string
    isha: string
    jumuah: string
  }
  location: {
    type: 'Point'
    /** GeoJSON order: [longitude, latitude]. Never [lat, lng]. */
    coordinates: [number, number]
  }
  createdAt: string
  updatedAt: string
}

export type MosqueSort = 'latest'

/** Query parameters accepted by `GET /api/mosques`. */
export interface MosqueListParams {
  page?: number
  limit?: number
  q?: string
  city?: string
  area?: string
  sort?: MosqueSort
}

/** `GET /api/mosques` response envelope. */
export interface MosqueListResponse {
  data: Mosque[]
  meta: PaginationMeta
}

/** `GET /api/mosques/:id` response envelope. */
export interface MosqueResponse {
  data: Mosque
}
