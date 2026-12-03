import { Link, useParams } from 'react-router-dom'
import { EmptyState } from '../../../shared/components/EmptyState'
import { ErrorState } from '../../../shared/components/ErrorState'
import { LoadingSpinner } from '../../../shared/components/LoadingSpinner'
import { ROUTES } from '../../../shared/constants/routes'
import {
  getApiErrorMessage,
  getApiErrorStatus,
} from '../../../shared/lib/apiError'
// Cross-feature access to the mosque detail goes through the mosques barrel.
import { useMosque } from '../../mosques'
import { GalleryManager } from '../components/GalleryManager'
import { GalleryUploader } from '../components/GalleryUploader'

const backLinkClass =
  'inline-flex rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800'

/**
 * Gallery management page for one mosque. Loads just enough mosque detail to
 * name the page, handles invalid/missing-mosque and generic load errors, and
 * composes the uploader + manager. The heavy gallery UI lives in child
 * components, not inline in the mosque view.
 */
export function GalleryManagePage() {
  const { id } = useParams()
  const mosqueQuery = useMosque(id)

  if (mosqueQuery.isPending) {
    return <LoadingSpinner label="Loading mosque…" />
  }

  if (mosqueQuery.isError) {
    const status = getApiErrorStatus(mosqueQuery.error)
    return (
      <section className="flex flex-col items-center gap-4">
        {status === 400 ? (
          <ErrorState
            title="Invalid mosque link"
            message="This mosque link is malformed. Please go back and try again."
          />
        ) : status === 404 ? (
          <EmptyState
            title="Mosque not found"
            message="This mosque could not be found — it may have been deleted."
          />
        ) : (
          <ErrorState
            title="Could not load the mosque"
            message={getApiErrorMessage(mosqueQuery.error, 'Please try again.')}
            onRetry={() => mosqueQuery.refetch()}
          />
        )}
        <Link to={ROUTES.mosques} className={backLinkClass}>
          Back to Mosques
        </Link>
      </section>
    )
  }

  const mosque = mosqueQuery.data

  return (
    <section aria-labelledby="gallery-heading" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            id="gallery-heading"
            className="text-2xl font-semibold text-slate-900 dark:text-slate-100"
          >
            Gallery
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Managing images for {mosque.mosqueName}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={ROUTES.mosqueView(mosque._id)} className={backLinkClass}>
            Back to Mosque
          </Link>
          <Link to={ROUTES.mosques} className={backLinkClass}>
            Back to Mosques
          </Link>
        </div>
      </div>

      <GalleryUploader mosqueId={mosque._id} />
      <GalleryManager mosqueId={mosque._id} />
    </section>
  )
}
