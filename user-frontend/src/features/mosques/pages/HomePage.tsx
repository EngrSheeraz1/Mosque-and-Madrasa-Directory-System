import { createSearchParams, useNavigate } from 'react-router-dom'
import { ROUTES } from '../../../shared/constants/routes'
import { LoadingSpinner } from '../../../shared/components/LoadingSpinner'
import { ErrorState } from '../../../shared/components/ErrorState'
import { EmptyState } from '../../../shared/components/EmptyState'
import { parseApiError } from '../../../shared/lib/apiError'
import { NearbyButton } from '../../nearby'
import { SearchBar } from '../components/SearchBar'
import type { MosqueSearchValues } from '../components/SearchBar'
import { MosqueList } from '../components/MosqueList'
import { useLatestMosques } from '../hooks/useMosques'
import { toMosqueSearchParams } from '../lib/searchParams'

/**
 * Home: hero + three-field search + Nearby button + latest-added mosques.
 * Submitting the search navigates to /mosques with only the non-empty filters.
 */
export function HomePage() {
  const navigate = useNavigate()
  const { data, isLoading, isError, error, refetch } = useLatestMosques()

  const handleSearch = (values: MosqueSearchValues) => {
    const search = createSearchParams(toMosqueSearchParams(values)).toString()
    navigate(search ? `${ROUTES.mosques}?${search}` : ROUTES.mosques)
  }

  return (
    <div data-testid="page-home" className="space-y-10">
      <section className="rounded-2xl bg-emerald-50 p-6 dark:bg-emerald-950/30 sm:p-10">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl">
          Find mosques across Pakistan
        </h1>
        <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-300">
          Search by mosque name, city, or area — view details, prayer timings,
          galleries, and locations.
        </p>
        <div className="mt-6 space-y-4">
          <SearchBar onSubmit={handleSearch} submitLabel="Search mosques" />
          <div>
            <NearbyButton />
          </div>
        </div>
      </section>

      <section aria-labelledby="latest-heading" className="space-y-4">
        <h2
          id="latest-heading"
          className="text-2xl font-semibold text-slate-900 dark:text-white"
        >
          Latest Added Mosques
        </h2>

        {isLoading ? (
          <LoadingSpinner label="Loading latest mosques…" />
        ) : isError ? (
          <ErrorState
            message={parseApiError(error).message}
            onRetry={() => void refetch()}
          />
        ) : data && data.data.length > 0 ? (
          <MosqueList mosques={data.data} />
        ) : (
          <EmptyState
            title="No mosques yet"
            message="Newly added mosques will appear here."
          />
        )}
      </section>
    </div>
  )
}
