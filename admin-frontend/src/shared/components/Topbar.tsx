interface TopbarProps {
  onLogout?: () => void
  logoutDisabled?: boolean
}

/**
 * Presentational top bar: brand label + logout control. It carries no page
 * heading — each page owns its own <h1> — and invokes `onLogout` so `shared`
 * stays independent of the auth feature.
 */
export function Topbar({ onLogout, logoutDisabled }: TopbarProps) {
  return (
    <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:px-6 dark:border-slate-700 dark:bg-slate-900">
      <span className="text-sm font-semibold text-slate-900 md:hidden dark:text-slate-100">
        Mosque Admin
      </span>
      <span className="hidden text-sm text-slate-500 md:inline dark:text-slate-400">
        Admin panel
      </span>
      <button
        type="button"
        onClick={onLogout}
        disabled={logoutDisabled}
        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        {logoutDisabled ? 'Signing out…' : 'Logout'}
      </button>
    </header>
  )
}
