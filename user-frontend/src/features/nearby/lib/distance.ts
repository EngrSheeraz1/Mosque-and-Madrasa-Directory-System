/**
 * Format a backend-provided distance for display. Under 1 km shows metres
 * ("450 m away"); 1 km and above shows kilometres to 2 decimals
 * ("3.42 km away"). Values come straight from the backend — no extra precision
 * is invented. Zero distance renders as "0 m away".
 */
export function formatNearbyDistance(
  distanceKm: number,
  distanceMeters: number,
): string {
  if (distanceKm < 1) {
    return `${Math.round(distanceMeters)} m away`
  }
  return `${distanceKm.toFixed(2)} km away`
}
