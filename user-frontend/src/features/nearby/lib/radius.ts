export const RADIUS_OPTIONS = [
  { label: '5 km', value: 5000 },
  { label: '10 km', value: 10000 },
  { label: '25 km', value: 25000 },
  { label: '50 km', value: 50000 },
] as const

/** Default search radius (10 km). */
export const DEFAULT_RADIUS = 10000

/** Human label for a radius value (e.g. 10000 → "10 km"). */
export function radiusLabel(value: number): string {
  const match = RADIUS_OPTIONS.find((option) => option.value === value)
  return match ? match.label : `${Math.round(value / 1000)} km`
}
