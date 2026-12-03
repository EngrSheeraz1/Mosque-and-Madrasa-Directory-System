import { Link, useNavigate, useParams } from 'react-router-dom'
import { LoadingSpinner } from '../../../shared/components/LoadingSpinner'
import { ROUTES } from '../../../shared/constants/routes'
import {
  getApiErrorMessage,
  getApiFieldErrors,
} from '../../../shared/lib/apiError'
import { MosqueForm } from '../components/MosqueForm'
import { MosqueLoadError } from '../components/MosqueLoadError'
import { useMosque } from '../hooks/useMosque'
import { useUpdateMosque } from '../hooks/useUpdateMosque'
import { mosqueToFormValues } from '../types/mosqueForm'
import type { MosqueFormValues } from '../types/mosqueForm'

const backLinkClass =
  'inline-flex rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800'

/**
 * Edit a mosque. The form only mounts once the mosque has loaded, so its default
 * values are the backend values (no stale reset needed). On success we navigate
 * to the view page; the update hook invalidates the list + this detail so nothing
 * stale is shown afterwards.
 */
export function MosqueEditPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const query = useMosque(id)
  const updateMutation = useUpdateMosque(id ?? '')

  if (query.isPending) {
    return <LoadingSpinner label="Loading mosque…" />
  }
  if (query.isError) {
    return <MosqueLoadError error={query.error} onRetry={() => query.refetch()} />
  }

  const mosque = query.data

  function handleSubmit(values: MosqueFormValues) {
    updateMutation.mutate(values, {
      onSuccess: (updated) => {
        navigate(ROUTES.mosqueView(updated._id), {
          state: { flash: `"${updated.mosqueName}" was updated.` },
        })
      },
    })
  }

  return (
    <section aria-labelledby="edit-heading" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1
          id="edit-heading"
          className="text-2xl font-semibold text-slate-900 dark:text-slate-100"
        >
          Edit Mosque
        </h1>
        <Link to={ROUTES.mosqueView(mosque._id)} className={backLinkClass}>
          Back to mosque
        </Link>
      </div>

      <MosqueForm
        mode="edit"
        defaultValues={mosqueToFormValues(mosque)}
        existingImageUrl={mosque.image?.url}
        submitting={updateMutation.isPending}
        serverError={
          updateMutation.isError
            ? getApiErrorMessage(
                updateMutation.error,
                'Could not update the mosque.',
              )
            : undefined
        }
        serverFieldErrors={
          updateMutation.isError
            ? getApiFieldErrors(updateMutation.error)
            : undefined
        }
        onSubmit={handleSubmit}
      />
    </section>
  )
}
