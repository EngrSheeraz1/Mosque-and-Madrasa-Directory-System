import { useSearchParams } from 'react-router-dom'
import { LoadingSpinner } from '../../../shared/components/LoadingSpinner'
import { ErrorState } from '../../../shared/components/ErrorState'
import { EmptyState } from '../../../shared/components/EmptyState'
import { parseApiError } from '../../../shared/lib/apiError'
import { FilterBar } from '../components/FilterBar'
import type { MosqueSearchValues } from '../components/SearchBar'
import { MosqueList } from '../components/MosqueList'
import { Pagination } from '../components/Pagination'
import { useMosques } from '../hooks/useMosques'
import { toMosqueSearchParams } from '../lib/searchParams'

const PAGE_SIZE = 12

/**
 * All Mosques: URL search params (`q`, `city`, `area`, `page`) are the single
 * source of truth, so searches are shareable and back/forward works. Changing a
 * filter resets to page 1; pagination is driven entirely by the backend meta.
 */
export function AllMosquesPage() {
  const [searchParams, setSearchParams] = useSearchParams()

  const q = searchParams.get('q')?.trim() ?? ''
  const city = searchParams.get('city')?.trim() ?? ''
  const area = searchParams.get('area')?.trim() ?? ''
  const parsedPage = Number.parseInt(searchParams.get('page') ?? '1', 10)
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1

  const filterValues: MosqueSearchValues = { q, city, area }
  const hasActiveFilters = Boolean(q || city || area)

  const { data, isLoading, isError, error, refetch } = useMosques({
    page,
    limit: PAGE_SIZE,
    q,
    city,
    area,
  })

  const applyFilters = (values: MosqueSearchValues) => {
    // Omitting `page` resets to page 1 whenever filters change.
    setSearchParams(toMosqueSearchParams(values))
  }

  const clearFilters = () => setSearchParams({})

  const goToPage = (next: number) => {
    const params = toMosqueSearchParams(filterValues)
    if (next > 1) params.page = String(next)
    setSearchParams(params)
  }

  return (
    <div data-testid="page-mosques" className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
          All Mosques
        </h1>
      </header>

      <FilterBar
        key={`${q}|${city}|${area}`}
        initialValues={filterValues}
        onApply={applyFilters}
        onClear={clearFilters}
      />

      {isLoading ? (
        <LoadingSpinner label="Loading mosques…" />
      ) : isError ? (
        <ErrorState
          message={parseApiError(error).message}
          onRetry={() => void refetch()}
        />
      ) : data && data.data.length > 0 ? (
        <>
          <p aria-live="polite" className="text-sm text-slate-500 dark:text-slate-400">
            {data.meta.total} mosque{data.meta.total === 1 ? '' : 's'} found
          </p>
          <MosqueList mosques={data.data} />
          <Pagination
            page={data.meta.page}
            totalPages={data.meta.totalPages}
            onPageChange={goToPage}
          />
        </>
      ) : (
        <EmptyState
          title="No mosques found"
          message={
            hasActiveFilters
              ? 'Try adjusting or clearing your filters.'
              : 'There are no mosques to display yet.'
          }
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Clear filters
              </button>
            ) : undefined
          }
        />
      )}
    </div>
  )
}
