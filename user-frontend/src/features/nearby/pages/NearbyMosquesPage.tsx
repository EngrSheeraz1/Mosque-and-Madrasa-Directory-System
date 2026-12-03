import { useState } from 'react'
import { LoadingSpinner } from '../../../shared/components/LoadingSpinner'
import { ErrorState } from '../../../shared/components/ErrorState'
import { EmptyState } from '../../../shared/components/EmptyState'
import { parseApiError } from '../../../shared/lib/apiError'
import { useGeolocation } from '../hooks/useGeolocation'
import type { GeolocationStatus } from '../hooks/useGeolocation'
import { useNearbyMosques } from '../hooks/useNearbyMosques'
import { NearbyMosqueCard } from '../components/NearbyMosqueCard'
import { RadiusSelector } from '../components/RadiusSelector'
import { DEFAULT_RADIUS, radiusLabel } from '../lib/radius'

/** Geolocation states the user can recover from by retrying. */
const RECOVERABLE: ReadonlySet<GeolocationStatus> = new Set([
  'permission-denied',
  'position-unavailable',
  'timeout',
  'unexpected-error',
])

function geolocationMessage(status: GeolocationStatus): string {
  switch (status) {
    case 'permission-denied':
      return 'Location permission was denied. You can enable location access in your browser settings and try again.'
    case 'position-unavailable':
      return 'Your location is currently unavailable. Please try again in a moment.'
    case 'timeout':
      return 'The location request timed out. Please try again.'
    case 'unsupported':
      return 'Your browser does not support location access, so nearby search is unavailable.'
    case 'insecure-context':
      return 'Location access requires HTTPS. Open this site through a secure connection.'
    default:
      return 'Something went wrong while getting your location. Please try again.'
  }
}

/**
 * Nearby mosques via browser geolocation. Nothing is requested until the user
 * clicks "Use my location". Once coordinates exist, the backend nearby API is
 * queried (nearest-first) and a radius selector refetches without re-prompting
 * for location.
 */
export function NearbyMosquesPage() {
  const geo = useGeolocation()
  const [radius, setRadius] = useState(DEFAULT_RADIUS)
  const nearby = useNearbyMosques({
    coordinates: geo.coordinates,
    maxDistance: radius,
  })

  const hasCoordinates = geo.coordinates != null
  const geoProblem =
    geo.status !== 'idle' &&
    geo.status !== 'requesting' &&
    geo.status !== 'success'

  return (
    <section data-testid="page-nearby" className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
          Nearby Mosques
        </h1>
        <p className="max-w-2xl text-slate-600 dark:text-slate-300">
          We use your location only to find mosques near you. Your location is
          never stored or shared.
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <button
          type="button"
          onClick={geo.request}
          disabled={geo.isRequesting}
          aria-busy={geo.isRequesting}
          className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span aria-hidden="true">📍</span>
          {geo.isRequesting
            ? 'Getting location…'
            : hasCoordinates
              ? 'Refresh location'
              : 'Use my location'}
        </button>
        {hasCoordinates ? (
          <RadiusSelector
            value={radius}
            onChange={setRadius}
            disabled={geo.isRequesting}
          />
        ) : null}
      </div>

      <div
        role="status"
        aria-live="polite"
        className="min-h-[1.25rem] text-sm text-slate-500 dark:text-slate-400"
      >
        {geo.status === 'requesting' ? 'Requesting your location…' : null}
        {geo.status === 'success' ? 'Using your current location.' : null}
      </div>

      {geoProblem ? (
        <div
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 p-6 dark:border-amber-900/50 dark:bg-amber-950/30"
        >
          <p className="text-sm text-amber-800 dark:text-amber-200">
            {geolocationMessage(geo.status)}
          </p>
          {RECOVERABLE.has(geo.status) ? (
            <button
              type="button"
              onClick={geo.request}
              disabled={geo.isRequesting}
              className="mt-3 inline-flex items-center rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-60"
            >
              Try again
            </button>
          ) : null}
        </div>
      ) : null}

      {hasCoordinates ? (
        nearby.isLoading ? (
          <LoadingSpinner label="Finding nearby mosques…" />
        ) : nearby.isError ? (
          <ErrorState
            message={parseApiError(nearby.error).message}
            onRetry={() => void nearby.refetch()}
          />
        ) : nearby.data && nearby.data.length > 0 ? (
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {nearby.data.map((mosque) => (
              <li key={mosque._id} className="flex">
                <NearbyMosqueCard mosque={mosque} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="No nearby mosques"
            message={`No mosques were found within ${radiusLabel(radius)} of your location.`}
          />
        )
      ) : !geoProblem ? (
        <p className="text-slate-500 dark:text-slate-400">
          Tap <span className="font-medium">Use my location</span> to see mosques
          closest to you.
        </p>
      ) : null}
    </section>
  )
}
