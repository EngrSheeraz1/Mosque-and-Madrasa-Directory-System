import type { MosqueFormValues } from '../schemas/mosqueFormSchema'
import type { AdminMosque } from './mosque'

export type { MosqueFormValues }

/** Blank defaults for the create form (nothing pre-selected). */
export const emptyMosqueFormValues: MosqueFormValues = {
  mosqueName: '',
  imamName: '',
  address: '',
  city: '',
  area: '',
  contactNumber: '',
  description: '',
  hasMadrasa: false,
  madrasaName: '',
  latitude: '',
  longitude: '',
  image: undefined,
  prayerTimings: {
    fajr: '',
    zuhr: '',
    asr: '',
    maghrib: '',
    isha: '',
    jumuah: '',
  },
}

/**
 * Map a fetched mosque to editable form values. Crucially, GeoJSON stores
 * coordinates as [longitude, latitude], so latitude = coordinates[1] and
 * longitude = coordinates[0] — never swap these.
 */
export function mosqueToFormValues(mosque: AdminMosque): MosqueFormValues {
  return {
    mosqueName: mosque.mosqueName,
    imamName: mosque.imamName,
    address: mosque.address,
    city: mosque.city,
    area: mosque.area,
    contactNumber: mosque.contactNumber,
    description: mosque.description ?? '',
    hasMadrasa: mosque.hasMadrasa,
    madrasaName: mosque.madrasaName ?? '',
    latitude: String(mosque.location.coordinates[1]),
    longitude: String(mosque.location.coordinates[0]),
    image: undefined,
    prayerTimings: { ...mosque.prayerTimings },
  }
}
