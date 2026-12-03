import { Link } from 'react-router-dom'
import { ROUTES } from '../constants/routes'

/**
 * 404 page for the catch-all (`*`) route. Lives in `shared/` (app-level,
 * feature-agnostic) per PLAN.md §3.2.
 */
export function NotFoundPage() {
  return (
    <section data-testid="page-not-found" className="py-16 text-center">
      <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
        404
      </p>
      <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
        Page not found
      </h1>
      <p className="mt-3 text-slate-500 dark:text-slate-400">
        The page you are looking for does not exist or has moved.
      </p>
      <Link
        to={ROUTES.home}
        className="mt-6 inline-block rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
      >
        Back to home
      </Link>
    </section>
  )
}
