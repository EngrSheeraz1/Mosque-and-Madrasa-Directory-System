import { Link, useSearchParams } from 'react-router-dom'
import { EmptyState } from '../../../shared/components/EmptyState'
import { ErrorState } from '../../../shared/components/ErrorState'
import { LoadingSpinner } from '../../../shared/components/LoadingSpinner'
import { Pagination } from '../../../shared/components/Pagination'
import { ROUTES } from '../../../shared/constants/routes'
import { getApiErrorMessage } from '../../../shared/lib/apiError'
// Cross-feature access to the mosque list goes through the mosques barrel.
import { useMosquesAdmin } from '../../mosques'

const manageLinkClass =
  'inline-flex shrink-0 rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700'
const addLinkClass =
  'inline-flex rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700'

/**
 * Galleries hub. Galleries are per-mosque (the backend only exposes
 * `/mosques/:id/gallery`), so this page simply lists mosques and links each to
 * its gallery management page. The page number lives in the URL.
 */
export function GalleryOverviewPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1)
  const list = useMosquesAdmin({ page })

  function goToPage(nextPage: number) {
    const next = new URLSearchParams(searchParams)
    next.set('page', String(nextPage))
    setSearchParams(next)
  }

  return (
    <section aria-labelledby="galleries-heading" className="flex flex-col gap-6">
      <div>
        <h1
          id="galleries-heading"
          className="text-2xl font-semibold text-slate-900 dark:text-slate-100"
        >
          Galleries
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Galleries are managed per mosque. Select a mosque to add, caption, or
          remove its images.
        </p>
      </div>

      {list.isLoading ? (
        <LoadingSpinner label="Loading mosques…" />
      ) : list.isError ? (
        <ErrorState
          title="Could not load mosques"
          message={getApiErrorMessage(list.error, 'Please try again.')}
          onRetry={() => list.refetch()}
        />
      ) : list.data && list.data.meta.total === 0 ? (
        <EmptyState
          title="No mosques yet"
          message="Add a mosque first, then you can manage its gallery here."
          action={
            <Link to={ROUTES.mosqueNew} className={addLinkClass}>
              Add Mosque
            </Link>
          }
        />
      ) : list.data ? (
        <>
          <ul className="flex flex-col gap-3">
            {list.data.data.map((mosque) => (
              <li
                key={mosque._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                    {mosque.mosqueName}
                  </p>
                  <p className="truncate text-sm text-slate-500 dark:text-slate-400">
                    {mosque.city} · {mosque.area}
                  </p>
                </div>
                <Link
                  to={ROUTES.mosqueGallery(mosque._id)}
                  aria-label={`Manage gallery for ${mosque.mosqueName}`}
                  className={manageLinkClass}
                >
                  Manage gallery
                </Link>
              </li>
            ))}
          </ul>
          <Pagination
            page={list.data.meta.page}
            totalPages={list.data.meta.totalPages}
            onPageChange={goToPage}
            disabled={list.isFetching}
          />
        </>
      ) : null}
    </section>
  )
}
