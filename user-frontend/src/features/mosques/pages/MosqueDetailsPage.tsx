import { Link, useParams } from 'react-router-dom'
import { ROUTES } from '../../../shared/constants/routes'
import { LoadingSpinner } from '../../../shared/components/LoadingSpinner'
import { ErrorState } from '../../../shared/components/ErrorState'
import { parseApiError } from '../../../shared/lib/apiError'
import { GallerySection } from '../../gallery'
import { PrayerTimingsTable } from '../components/PrayerTimingsTable'
import { MosqueMap } from '../components/MosqueMap'
import { DirectionsLink } from '../components/DirectionsLink'
import { useMosque } from '../hooks/useMosque'

/** A centered message block for the not-found / invalid-link states. */
function DetailsNotice({
  title,
  message,
}: {
  title: string
  message: string
}) {
  return (
    <div className="py-16 text-center">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
        {title}
      </h1>
      <p className="mt-3 text-slate-500 dark:text-slate-400">{message}</p>
      <Link
        to={ROUTES.mosques}
        className="mt-6 inline-block rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
      >
        Browse all mosques
      </Link>
    </div>
  )
}

function sanitizeTel(contactNumber: string): string | null {
  const cleaned = contactNumber.replace(/[^\d+]/g, '')
  return /\d/.test(cleaned) ? cleaned : null
}

export function MosqueDetailsPage() {
  const { id } = useParams<{ id: string }>()
  const { data: mosque, isLoading, isError, error, refetch } = useMosque(id)

  if (isLoading) {
    return <LoadingSpinner label="Loading mosque…" />
  }

  if (isError) {
    const { status, message } = parseApiError(error)
    if (status === 404) {
      return (
        <DetailsNotice
          title="Mosque not found"
          message="This mosque may have been removed, or the link is out of date."
        />
      )
    }
    if (status === 400) {
      return (
        <DetailsNotice
          title="Invalid mosque link"
          message="This link doesn’t point to a valid mosque."
        />
      )
    }
    return <ErrorState message={message} onRetry={() => void refetch()} />
  }

  if (!mosque) {
    return <ErrorState onRetry={() => void refetch()} />
  }

  const telHref = sanitizeTel(mosque.contactNumber)

  return (
    <article className="space-y-8">
      <div className="overflow-hidden rounded-2xl bg-slate-100 dark:bg-slate-800">
        {mosque.image?.url ? (
          <img
            src={mosque.image.url}
            alt={mosque.mosqueName}
            className="max-h-96 w-full object-cover"
          />
        ) : (
          <div
            role="img"
            aria-label="No image available"
            className="flex h-56 w-full items-center justify-center text-slate-400 dark:text-slate-500"
          >
            <span aria-hidden="true" className="text-6xl">
              🕌
            </span>
          </div>
        )}
      </div>

      <header className="space-y-1">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
          {mosque.mosqueName}
        </h1>
        <p className="text-slate-600 dark:text-slate-300">
          Imam: {mosque.imamName}
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="info-heading" className="space-y-3">
          <h2
            id="info-heading"
            className="text-xl font-semibold text-slate-900 dark:text-white"
          >
            Details
          </h2>
          <dl className="space-y-2 text-sm">
            <div className="flex gap-2">
              <dt className="w-28 shrink-0 font-medium text-slate-500 dark:text-slate-400">
                Address
              </dt>
              <dd className="text-slate-700 dark:text-slate-200">
                {mosque.address}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-28 shrink-0 font-medium text-slate-500 dark:text-slate-400">
                City / Area
              </dt>
              <dd className="text-slate-700 dark:text-slate-200">
                {mosque.city}, {mosque.area}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-28 shrink-0 font-medium text-slate-500 dark:text-slate-400">
                Contact
              </dt>
              <dd className="text-slate-700 dark:text-slate-200">
                {telHref ? (
                  <a
                    href={`tel:${telHref}`}
                    className="text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    {mosque.contactNumber}
                  </a>
                ) : (
                  mosque.contactNumber
                )}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-28 shrink-0 font-medium text-slate-500 dark:text-slate-400">
                Madrasa
              </dt>
              <dd className="text-slate-700 dark:text-slate-200">
                {mosque.hasMadrasa
                  ? (mosque.madrasaName ?? 'Available')
                  : 'Not available'}
              </dd>
            </div>
          </dl>

          {mosque.description ? (
            <p className="pt-2 text-slate-700 dark:text-slate-200">
              {mosque.description}
            </p>
          ) : null}
        </section>

        <section aria-labelledby="timings-heading" className="space-y-3">
          <h2
            id="timings-heading"
            className="text-xl font-semibold text-slate-900 dark:text-white"
          >
            Prayer Timings
          </h2>
          <PrayerTimingsTable timings={mosque.prayerTimings} />
        </section>
      </div>

      <section aria-labelledby="location-heading" className="space-y-3">
        <h2
          id="location-heading"
          className="text-xl font-semibold text-slate-900 dark:text-white"
        >
          Location
        </h2>
        <MosqueMap
          coordinates={mosque.location.coordinates}
          title={mosque.mosqueName}
        />
        <DirectionsLink coordinates={mosque.location.coordinates} />
      </section>

      <section aria-labelledby="gallery-heading" className="space-y-3">
        <h2
          id="gallery-heading"
          className="text-xl font-semibold text-slate-900 dark:text-white"
        >
          Gallery
        </h2>
        <GallerySection mosqueId={mosque._id} />
      </section>
    </article>
  )
}
