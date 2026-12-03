import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { ROUTES } from '../constants/routes'

interface NavbarProps {
  /**
   * App-injected actions rendered on the right of the bar (e.g. the dark-mode
   * toggle). Injected from the `app/` layer so `shared/` never imports a
   * feature — honoring the dependency rules in PLAN.md §3.4.
   */
  actions?: ReactNode
}

const NAV_LINKS = [
  { to: ROUTES.home, label: 'Home', end: true },
  { to: ROUTES.mosques, label: 'All Mosques', end: false },
  { to: ROUTES.nearby, label: 'Nearby Mosques', end: false },
] as const

function linkClasses({ isActive }: { isActive: boolean }): string {
  const base =
    'rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-slate-100 dark:hover:bg-slate-800'
  const active = isActive
    ? 'text-emerald-700 dark:text-emerald-400'
    : 'text-slate-600 dark:text-slate-300'
  return `${base} ${active}`
}

export function Navbar({ actions }: NavbarProps) {
  return (
    <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <NavLink
          to={ROUTES.home}
          className="text-lg font-semibold text-slate-900 dark:text-white"
        >
          Masjid Directory
        </NavLink>

        <nav aria-label="Main" className="flex items-center gap-2">
          <ul className="flex flex-wrap items-center gap-1">
            {NAV_LINKS.map((link) => (
              <li key={link.to}>
                <NavLink to={link.to} end={link.end} className={linkClasses}>
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
          {actions ? <div className="ml-1">{actions}</div> : null}
        </nav>
      </div>
    </header>
  )
}
