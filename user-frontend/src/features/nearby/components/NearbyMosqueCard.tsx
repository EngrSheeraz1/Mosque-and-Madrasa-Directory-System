import { Link } from 'react-router-dom'
import { ROUTES } from '../../../shared/constants/routes'
import type { NearbyMosque } from '../types/nearby'
import { NearbyDistanceBadge } from './NearbyDistanceBadge'

interface NearbyMosqueCardProps {
  mosque: NearbyMosque
}

/**
 * Result card for the nearby list: image/placeholder, name, distance, city,
 * area, address, and a View Details link to the shared `/mosques/:id` route.
 */
export function NearbyMosqueCard({ mosque }: NearbyMosqueCardProps) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800">
        {mosque.image?.url ? (
          <img
            src={mosque.image.url}
            alt={mosque.mosqueName}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <div
            data-testid="mosque-card-placeholder"
            role="img"
            aria-label="No image available"
            className="flex h-full w-full items-center justify-center text-slate-400 dark:text-slate-500"
          >
            <span aria-hidden="true" className="text-4xl">
              🕌
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
          {mosque.mosqueName}
        </h3>
        <NearbyDistanceBadge
          distanceKm={mosque.distanceKm}
          distanceMeters={mosque.distanceMeters}
        />
        <p className="mt-1 text-sm font-medium text-emerald-700 dark:text-emerald-400">
          {mosque.city}
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {mosque.area}
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {mosque.address}
        </p>
        <Link
          to={ROUTES.mosqueDetails(mosque._id)}
          className="mt-3 inline-flex w-fit items-center rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
        >
          View Details
        </Link>
      </div>
    </article>
  )
}
