interface LoadingSpinnerProps {
  /** Accessible label announced to assistive tech. */
  label?: string
}

/**
 * A minimal accessible loading indicator. Used by feature pages (from Phase 9)
 * while queries are in flight.
 */
export function LoadingSpinner({ label = 'Loading…' }: LoadingSpinnerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-3 py-10 text-slate-500 dark:text-slate-400"
    >
      <span
        aria-hidden="true"
        className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-emerald-600 dark:border-slate-700 dark:border-t-emerald-400"
      />
      <span>{label}</span>
    </div>
  )
}
