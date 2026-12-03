/**
 * Centralized, typed access to the frontend environment (see .env.example).
 * Single source of truth so the Axios base URL and the Google Maps key are each
 * read in exactly one place.
 */

/** Backend API base URL. Falls back to the local dev backend when unset. */
export const API_URL: string =
  import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api'

/** Google Maps browser key (public by nature). Empty string when unconfigured. */
export const GOOGLE_MAPS_API_KEY: string =
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? ''

/** True when a Google Maps browser key is configured. */
export const hasGoogleMapsKey: boolean = GOOGLE_MAPS_API_KEY.length > 0
