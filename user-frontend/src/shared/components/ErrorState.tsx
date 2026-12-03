interface ErrorStateProps {
  title?: string
  message?: string
  /** Optional retry handler (e.g. TanStack Query `refetch`). */
  onRetry?: () => void
}

/**
 * A generic error panel rendered from the `{ message }` API envelope
 * (PLAN.md §6/§11.2). Feature pages wire real errors in from Phase 9.
 */
export function ErrorState({
  title = 'Something went wrong',
  message = 'Please try again in a moment.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/50 dark:bg-red-950/40"
    >
      <h2 className="text-lg font-semibold text-red-800 dark:text-red-300">
        {title}
      </h2>
      <p className="mt-2 text-sm text-red-700 dark:text-red-400">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
        >
          Try again
        </button>
      ) : null}
    </div>
  )
}
