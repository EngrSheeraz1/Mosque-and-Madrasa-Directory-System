/**
 * Admin mosque list item — FROZEN Backend Phase 5 contract.
 * Note: derived fields (cityKey, areaKey, __v) are NOT part of the contract.
 */

export interface MosqueImage {
  url: string
  publicId: string
}

export interface PrayerTimings {
  fajr: string
  zuhr: string
  asr: string
  maghrib: string
  isha: string
  jumuah: string
}

export interface MosqueLocation {
  type: 'Point'
  coordinates: [number, number] // [longitude, latitude]
}

export interface AdminMosque {
  _id: string
  mosqueName: string
  imamName: string
  image?: MosqueImage
  address: string
  city: string
  area: string
  contactNumber: string
  description?: string
  hasMadrasa: boolean
  madrasaName?: string
  prayerTimings: PrayerTimings
  location: MosqueLocation
  createdAt: string
  updatedAt: string
}
