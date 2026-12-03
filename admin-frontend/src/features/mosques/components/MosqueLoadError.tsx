import { Link } from 'react-router-dom'
import { EmptyState } from '../../../shared/components/EmptyState'
import { ErrorState } from '../../../shared/components/ErrorState'
import { ROUTES } from '../../../shared/constants/routes'
import {
  getApiErrorMessage,
  getApiErrorStatus,
} from '../../../shared/lib/apiError'

interface MosqueLoadErrorProps {
  error: unknown
  onRetry?: () => void
}

const backLinkClass =
  'inline-flex rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800'

/**
 * Branches a failed mosque-detail load into the right state:
 *  - 400 → malformed link (no retry; the id itself is invalid)
 *  - 404 → not found (likely deleted)
 *  - otherwise → generic error with a retry
 * Always offers a way back to the list.
 */
export function MosqueLoadError({ error, onRetry }: MosqueLoadErrorProps) {
  const status = getApiErrorStatus(error)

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
          message={getApiErrorMessage(error, 'Please try again.')}
          onRetry={onRetry}
        />
      )}
      <Link to={ROUTES.mosques} className={backLinkClass}>
        Back to Mosques
      </Link>
    </section>
  )
}
