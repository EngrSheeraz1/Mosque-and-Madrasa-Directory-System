import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ROUTES } from '../../../shared/constants/routes'
import { EmptyState } from '../../../shared/components/EmptyState'
import { ErrorState } from '../../../shared/components/ErrorState'
import { LoadingSpinner } from '../../../shared/components/LoadingSpinner'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { Pagination } from '../../../shared/components/Pagination'
import { getApiErrorMessage } from '../../../shared/lib/apiError'
import { MosqueTable } from '../components/MosqueTable'
import { useMosquesAdmin } from '../hooks/useMosquesAdmin'
import { useDeleteMosque } from '../hooks/useDeleteMosque'
import type { AdminMosque } from '../types/mosque'

const inputClass =
  'w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100'
const labelClass = 'text-xs font-medium text-slate-600 dark:text-slate-300'

export function MosqueListPage() {
  const [searchParams, setSearchParams] = useSearchParams()

  // The URL is the single source of truth for page + filters.
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1)
  const q = searchParams.get('q') ?? ''
  const city = searchParams.get('city') ?? ''
  const area = searchParams.get('area') ?? ''
  const hasFilters = Boolean(q || city || area)

  // Local, editable copies of the filter inputs (synced from the URL).
  const [qInput, setQInput] = useState(q)
  const [cityInput, setCityInput] = useState(city)
  const [areaInput, setAreaInput] = useState(area)
  useEffect(() => setQInput(q), [q])
  useEffect(() => setCityInput(city), [city])
  useEffect(() => setAreaInput(area), [area])

  const [target, setTarget] = useState<AdminMosque | null>(null)
  const [flash, setFlash] = useState<string | null>(null)

  const list = useMosquesAdmin({
    page,
    q: q || undefined,
    city: city || undefined,
    area: area || undefined,
  })
  const deleteMutation = useDeleteMosque()

  function applyFilters(event: FormEvent) {
    event.preventDefault()
    const next = new URLSearchParams()
    if (qInput.trim()) next.set('q', qInput.trim())
    if (cityInput.trim()) next.set('city', cityInput.trim())
    if (areaInput.trim()) next.set('area', areaInput.trim())
    next.set('page', '1') // any filter change resets to the first page
    setSearchParams(next)
  }

  function clearFilters() {
    setSearchParams(new URLSearchParams())
  }

  function goToPage(nextPage: number) {
    const next = new URLSearchParams(searchParams)
    next.set('page', String(nextPage))
    setSearchParams(next)
  }

  function requestDelete(mosque: AdminMosque) {
    deleteMutation.reset()
    setTarget(mosque)
  }

  function cancelDelete() {
    if (deleteMutation.isPending) return
    deleteMutation.reset()
    setTarget(null)
  }

  function confirmDelete() {
    if (!target) return
    const currentCount = list.data?.data.length ?? 0
    const name = target.mosqueName
    deleteMutation.mutate(target._id, {
      onSuccess: () => {
        setFlash(`"${name}" was deleted.`)
        setTarget(null)
        // Removing the last row on a page > 1 would leave it empty — step back.
        if (currentCount <= 1 && page > 1) {
          goToPage(page - 1)
        }
      },
    })
  }

  return (
    <section aria-labelledby="mosques-heading" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1
          id="mosques-heading"
          className="text-2xl font-semibold text-slate-900 dark:text-slate-100"
        >
          Mosques
        </h1>
        <div className="flex items-center gap-3">
          {list.data ? (
            <span className="text-sm text-slate-500 dark:text-slate-400">
              {list.data.meta.total} total
            </span>
          ) : null}
          <Link
            to={ROUTES.mosqueNew}
            className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Add Mosque
          </Link>
        </div>
      </div>

      <form
        onSubmit={applyFilters}
        aria-label="Search and filter mosques"
        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4 dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="filter-q" className={labelClass}>
            Search
          </label>
          <input
            id="filter-q"
            type="search"
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            placeholder="Mosque name…"
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="filter-city" className={labelClass}>
            City
          </label>
          <input
            id="filter-city"
            type="text"
            value={cityInput}
            onChange={(e) => setCityInput(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="filter-area" className={labelClass}>
            Area
          </label>
          <input
            id="filter-area"
            type="text"
            value={areaInput}
            onChange={(e) => setAreaInput(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="flex items-end gap-2">
          <button
            type="submit"
            className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Search
          </button>
          {hasFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </form>

      {flash ? (
        <div
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {flash}
        </div>
      ) : null}

      {list.isLoading ? (
        <LoadingSpinner label="Loading mosques…" />
      ) : list.isError ? (
        <ErrorState
          title="Could not load mosques"
          message={getApiErrorMessage(list.error, 'Please try again.')}
          onRetry={() => list.refetch()}
        />
      ) : list.data && list.data.meta.total === 0 ? (
        hasFilters ? (
          <EmptyState
            title="No mosques match your filters"
            message="Try different search terms, or clear the filters to see all mosques."
            action={
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Clear filters
              </button>
            }
          />
        ) : (
          <EmptyState
            title="No mosques yet"
            message="The directory has no mosques yet."
          />
        )
      ) : list.data ? (
        <>
          <MosqueTable mosques={list.data.data} onDelete={requestDelete} />
          <Pagination
            page={list.data.meta.page}
            totalPages={list.data.meta.totalPages}
            onPageChange={goToPage}
            disabled={list.isFetching}
          />
        </>
      ) : null}

      <ConfirmDialog
        open={target !== null}
        title="Delete mosque"
        description={
          target ? (
            <>
              Are you sure you want to delete{' '}
              <strong className="font-semibold">{target.mosqueName}</strong>? This
              also removes its gallery and images and cannot be undone.
            </>
          ) : null
        }
        confirmLabel="Delete"
        confirming={deleteMutation.isPending}
        errorMessage={
          deleteMutation.isError
            ? getApiErrorMessage(deleteMutation.error, 'Could not delete the mosque.')
            : undefined
        }
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      />
    </section>
  )
}
