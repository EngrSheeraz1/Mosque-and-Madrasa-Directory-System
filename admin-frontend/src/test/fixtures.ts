import type { AdminStats } from '../features/dashboard/types/stats'
import type { AdminMosque } from '../features/mosques/types/mosque'
import type { GalleryImage } from '../features/gallery/types/gallery'

/** Dashboard totals fixture (frozen GET /admin/stats shape). */
export const mockStats: AdminStats = {
  totalMosques: 42,
  totalCities: 7,
  totalMadaris: 15,
}

/** Build an admin mosque matching the frozen GET /mosques item shape. */
export function makeMosque(overrides: Partial<AdminMosque> = {}): AdminMosque {
  return {
    _id: 'mosque-1',
    mosqueName: 'Jamia Masjid Fixture',
    imamName: 'Imam Abdullah',
    image: { url: 'https://cdn.example.com/mosque.jpg', publicId: 'mosques/fixture' },
    address: '1 Fixture Road',
    city: 'Islamabad',
    area: 'G-10',
    contactNumber: '+92 300 1234567',
    description: 'A fixture mosque used in tests.',
    hasMadrasa: true,
    madrasaName: 'Madrasa Al-Noor',
    prayerTimings: {
      fajr: '05:00',
      zuhr: '13:00',
      asr: '16:30',
      maghrib: '18:45',
      isha: '20:00',
      jumuah: '13:30',
    },
    location: { type: 'Point', coordinates: [73.06, 33.7] },
    createdAt: '2026-01-05T00:00:00.000Z',
    updatedAt: '2026-01-06T00:00:00.000Z',
    ...overrides,
  }
}

/** A small default admin list: one with madrasa + image, one without either. */
export const mockMosques: AdminMosque[] = [
  makeMosque({
    _id: 'mosque-1',
    mosqueName: 'Jamia Masjid Fixture',
    city: 'Islamabad',
    area: 'G-10',
  }),
  makeMosque({
    _id: 'mosque-2',
    mosqueName: 'Masjid Noor',
    city: 'Lahore',
    area: 'Gulberg',
    hasMadrasa: false,
    madrasaName: undefined,
    image: undefined,
  }),
]

/** Build a gallery image matching the frozen GET /mosques/:id/gallery item shape. */
export function makeGalleryImage(
  overrides: Partial<GalleryImage> = {},
): GalleryImage {
  return {
    _id: 'gallery-1',
    mosqueId: 'mosque-1',
    image: {
      url: 'https://cdn.example.com/gallery-1.jpg',
      publicId: 'gallery/one',
    },
    caption: 'Main entrance',
    createdAt: '2026-02-01T00:00:00.000Z',
    updatedAt: '2026-02-01T00:00:00.000Z',
    ...overrides,
  }
}

/**
 * Default gallery for a mosque (already in backend order: createdAt asc). The
 * middle item has no caption so tests exercise the "missing caption" path.
 */
export const mockGallery: GalleryImage[] = [
  makeGalleryImage({
    _id: 'gallery-1',
    caption: 'Main entrance',
    createdAt: '2026-02-01T00:00:00.000Z',
  }),
  makeGalleryImage({
    _id: 'gallery-2',
    caption: undefined,
    image: { url: 'https://cdn.example.com/gallery-2.jpg', publicId: 'gallery/two' },
    createdAt: '2026-02-02T00:00:00.000Z',
  }),
  makeGalleryImage({
    _id: 'gallery-3',
    caption: 'Prayer hall',
    image: { url: 'https://cdn.example.com/gallery-3.jpg', publicId: 'gallery/three' },
    createdAt: '2026-02-03T00:00:00.000Z',
  }),
]
