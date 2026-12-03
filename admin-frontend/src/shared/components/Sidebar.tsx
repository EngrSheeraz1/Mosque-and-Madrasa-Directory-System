import { Link, NavLink } from 'react-router-dom'
import { ROUTES } from '../constants/routes'

/**
 * Admin navigation. Galleries are per-mosque (the backend only exposes
 * `/mosques/:id/gallery`); the top-level "Gallery" link opens a hub that lists
 * mosques and links each to its gallery management page.
 */
export function Sidebar() {
  const linkBase =
    'block rounded-md px-3 py-2 text-sm font-medium transition-colors'
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `${linkBase} ${
      isActive
        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
    }`

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white p-4 md:flex dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-6 px-2">
        <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Mosque Admin
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Directory management
        </p>
      </div>
      <Link
        to={ROUTES.mosqueNew}
        className="mb-4 rounded-md bg-emerald-600 px-3 py-2 text-center text-sm font-semibold text-white hover:bg-emerald-700"
      >
        + Add Mosque
      </Link>
      <nav className="flex flex-col gap-1">
        <NavLink to={ROUTES.dashboard} end className={linkClass}>
          Dashboard
        </NavLink>
        <NavLink to={ROUTES.mosques} className={linkClass}>
          Mosques
        </NavLink>
        <NavLink to={ROUTES.gallery} className={linkClass}>
          Gallery
        </NavLink>
      </nav>
    </aside>
  )
}
