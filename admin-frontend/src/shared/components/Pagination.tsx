interface PaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  /** Disable controls (e.g. while a page is fetching). */
  disabled?: boolean
}

/**
 * Minimal, accessible pager driven entirely by the backend `meta`. It exposes
 * previous/next controls plus a "Page X of Y" status; callers own where the
 * page value is stored (this app keeps it in the URL).
 */
export function Pagination({
  page,
  totalPages,
  onPageChange,
  disabled = false,
}: PaginationProps) {
  if (totalPages <= 1) return null

  const canPrev = page > 1
  const canNext = page < totalPages
  const btn =
    'rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800'

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between gap-4 pt-4"
    >
      <button
        type="button"
        className={btn}
        onClick={() => onPageChange(page - 1)}
        disabled={disabled || !canPrev}
      >
        Previous
      </button>
      <span
        aria-live="polite"
        className="text-sm text-slate-600 dark:text-slate-300"
      >
        Page {page} of {totalPages}
      </span>
      <button
        type="button"
        className={btn}
        onClick={() => onPageChange(page + 1)}
        disabled={disabled || !canNext}
      >
        Next
      </button>
    </nav>
  )
}
