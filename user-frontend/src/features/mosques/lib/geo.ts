/**
 * Coordinate helpers. The backend stores GeoJSON `[longitude, latitude]`; the
 * Google Maps SDK and the directions URL both want them the other way around.
 * Doing the swap in ONE place prevents lat/lng drift (PLAN.md §5.4).
 */

export interface LatLngLiteral {
  lat: number
  lng: number
}

/** Convert GeoJSON `[longitude, latitude]` → Google Maps `{ lat, lng }`. */
export function coordinatesToLatLng(
  coordinates: [number, number],
): LatLngLiteral {
  const [longitude, latitude] = coordinates
  return { lat: latitude, lng: longitude }
}

/**
 * Build the external Google Maps directions URL. Destination is `lat,lng`
 * (Google's order), derived from the GeoJSON `[lng, lat]` input.
 */
export function buildDirectionsUrl(coordinates: [number, number]): string {
  const [longitude, latitude] = coordinates
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`
}
