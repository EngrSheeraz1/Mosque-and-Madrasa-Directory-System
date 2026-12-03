import { Link, useLocation, useParams } from 'react-router-dom'
import { LoadingSpinner } from '../../../shared/components/LoadingSpinner'
import { ROUTES } from '../../../shared/constants/routes'
import { MosqueDetailsView } from '../components/MosqueDetailsView'
import { MosqueLoadError } from '../components/MosqueLoadError'
import { useMosque } from '../hooks/useMosque'

const backLinkClass =
  'inline-flex rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800'
const editLinkClass =
  'inline-flex rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700'

/** Read-only admin view of a single mosque, with edit + back actions. */
export function MosqueViewPage() {
  const { id } = useParams()
  const location = useLocation()
  const query = useMosque(id)
  const flash = (location.state as { flash?: string } | null)?.flash

  if (query.isPending) {
    return <LoadingSpinner label="Loading mosque…" />
  }
  if (query.isError) {
    return <MosqueLoadError error={query.error} onRetry={() => query.refetch()} />
  }

  const mosque = query.data

  return (
    <section aria-labelledby="view-heading" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1
          id="view-heading"
          className="text-2xl font-semibold text-slate-900 dark:text-slate-100"
        >
          {mosque.mosqueName}
        </h1>
        <div className="flex flex-wrap gap-2">
          <Link to={ROUTES.mosques} className={backLinkClass}>
            Back to Mosques
          </Link>
          <Link to={ROUTES.mosqueGallery(mosque._id)} className={backLinkClass}>
            Manage Gallery
          </Link>
          <Link to={ROUTES.mosqueEdit(mosque._id)} className={editLinkClass}>
            Edit Mosque
          </Link>
        </div>
      </div>

      {flash ? (
        <div
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {flash}
        </div>
      ) : null}

      <MosqueDetailsView mosque={mosque} />
    </section>
  )
}
