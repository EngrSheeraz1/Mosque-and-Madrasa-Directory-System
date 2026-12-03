import { Link, useNavigate } from 'react-router-dom'
import { ROUTES } from '../../../shared/constants/routes'
import {
  getApiErrorMessage,
  getApiFieldErrors,
} from '../../../shared/lib/apiError'
import { MosqueForm } from '../components/MosqueForm'
import { useCreateMosque } from '../hooks/useCreateMosque'
import { emptyMosqueFormValues } from '../types/mosqueForm'
import type { MosqueFormValues } from '../types/mosqueForm'

const backLinkClass =
  'inline-flex rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800'

/**
 * Create a mosque. On success we navigate to the NEW mosque's view page (so the
 * admin immediately sees the saved record) and pass a one-off success flash via
 * router state. On failure we stay on the form with values intact.
 */
export function MosqueCreatePage() {
  const navigate = useNavigate()
  const createMutation = useCreateMosque()

  function handleSubmit(values: MosqueFormValues) {
    createMutation.mutate(values, {
      onSuccess: (created) => {
        navigate(ROUTES.mosqueView(created._id), {
          state: { flash: `"${created.mosqueName}" was created.` },
        })
      },
    })
  }

  return (
    <section aria-labelledby="create-heading" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1
          id="create-heading"
          className="text-2xl font-semibold text-slate-900 dark:text-slate-100"
        >
          Add Mosque
        </h1>
        <Link to={ROUTES.mosques} className={backLinkClass}>
          Back to Mosques
        </Link>
      </div>

      <MosqueForm
        mode="create"
        defaultValues={emptyMosqueFormValues}
        submitting={createMutation.isPending}
        serverError={
          createMutation.isError
            ? getApiErrorMessage(
                createMutation.error,
                'Could not create the mosque.',
              )
            : undefined
        }
        serverFieldErrors={
          createMutation.isError
            ? getApiFieldErrors(createMutation.error)
            : undefined
        }
        onSubmit={handleSubmit}
      />
    </section>
  )
}
