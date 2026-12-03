import type { ReactNode } from 'react'

interface EmptyStateProps {
  title?: string
  message?: string
  /** Optional call-to-action (e.g. a link back to the full list). */
  action?: ReactNode
}

/**
 * Neutral "nothing here" placeholder used by list/detail pages when a query
 * returns no results. Wired in from Phase 9.
 */
export function EmptyState({
  title = 'Nothing to show',
  message = 'There are no results to display yet.',
  action,
}: EmptyStateProps) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 p-10 text-center dark:border-slate-700">
      <h2 className="text-lg font-semibold text-slate-700 dark:text-slate-200">
        {title}
      </h2>
      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
        {message}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}
