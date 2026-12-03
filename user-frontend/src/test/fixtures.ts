import type { Mosque, MosqueListResponse } from '../features/mosques/types/mosque'
import type { PaginationMeta } from '../shared/types/api'
import type { GalleryImage } from '../features/gallery/types/gallery'
import type { NearbyMosque } from '../features/nearby/types/nearby'

/** Build a full Mosque with sensible defaults; override any field per test. */
export function makeMosque(overrides: Partial<Mosque> = {}): Mosque {
  return {
    _id: 'mosque-1',
    mosqueName: 'Faisal Mosque',
    imamName: 'Imam Abdullah',
    image: { url: 'https://cdn.example.com/faisal.jpg', publicId: 'm/faisal' },
    address: 'Shah Faisal Ave, E-8',
    city: 'Islamabad',
    area: 'E-8',
    contactNumber: '+92 51 1234567',
    description: 'A large national mosque.',
    hasMadrasa: true,
    madrasaName: 'Jamia Faisal',
    prayerTimings: {
      fajr: '05:12',
      zuhr: '12:30',
      asr: '16:00',
      maghrib: '18:45',
      isha: '20:00',
      jumuah: 'After Zuhr',
    },
    // GeoJSON [longitude, latitude] — Islamabad.
    location: { type: 'Point', coordinates: [73.0479, 33.6844] },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

/** Build a paginated list response from an array of mosques. */
export function makeListResponse(
  mosques: Mosque[],
  meta: Partial<PaginationMeta> = {},
): MosqueListResponse {
  return {
    data: mosques,
    meta: {
      page: 1,
      limit: 12,
      total: mosques.length,
      totalPages: mosques.length === 0 ? 0 : 1,
      ...meta,
    },
  }
}

/** Build a nearby mosque (a Mosque plus backend distances). */
export function makeNearbyMosque(
  overrides: Partial<NearbyMosque> = {},
): NearbyMosque {
  return {
    ...makeMosque(),
    distanceMeters: 500,
    distanceKm: 0.5,
    ...overrides,
  }
}

/** Build a gallery image with defaults. */
export function makeGalleryImage(
  overrides: Partial<GalleryImage> = {},
): GalleryImage {
  return {
    _id: 'gallery-1',
    mosqueId: 'mosque-1',
    image: { url: 'https://cdn.example.com/g1.jpg', publicId: 'g/1' },
    caption: 'Main prayer hall',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}
