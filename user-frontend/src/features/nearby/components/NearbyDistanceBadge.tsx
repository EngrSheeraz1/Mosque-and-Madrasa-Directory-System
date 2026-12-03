import { formatNearbyDistance } from '../lib/distance'

interface NearbyDistanceBadgeProps {
  distanceKm: number
  distanceMeters: number
}

/** Accessible distance pill (text carries the meaning, not an icon). */
export function NearbyDistanceBadge({
  distanceKm,
  distanceMeters,
}: NearbyDistanceBadgeProps) {
  return (
    <span className="inline-flex w-fit items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
      {formatNearbyDistance(distanceKm, distanceMeters)}
    </span>
  )
}
