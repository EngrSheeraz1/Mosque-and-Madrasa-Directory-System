import { buildDirectionsUrl } from '../lib/geo'

interface DirectionsLinkProps {
  /** GeoJSON `[longitude, latitude]`. */
  coordinates: [number, number]
  label?: string
}

/**
 * External "Get Directions" link to Google Maps. Works with or without a Maps
 * API key (no SDK needed) and opens safely in a new tab.
 */
export function DirectionsLink({
  coordinates,
  label = 'Get Directions',
}: DirectionsLinkProps) {
  return (
    <a
      href={buildDirectionsUrl(coordinates)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
    >
      <span aria-hidden="true">🧭</span>
      {label}
    </a>
  )
}
