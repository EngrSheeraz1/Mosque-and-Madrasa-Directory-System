import { SearchBar } from './SearchBar'
import type { MosqueSearchValues } from './SearchBar'

interface FilterBarProps {
  initialValues: MosqueSearchValues
  /** Apply new filters (resets to page 1 upstream). */
  onApply: (values: MosqueSearchValues) => void
  /** Clear all filters. */
  onClear: () => void
}

/**
 * All-Mosques filter panel. Wraps `SearchBar` (no duplicated form logic) and
 * always exposes a Clear action. The page seeds `initialValues` from the URL
 * and remounts this via a `key` when those URL filters change externally.
 */
export function FilterBar({ initialValues, onApply, onClear }: FilterBarProps) {
  return (
    <section
      aria-label="Filter mosques"
      className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
    >
      <SearchBar
        idPrefix="filter"
        initialValues={initialValues}
        onSubmit={onApply}
        onClear={onClear}
        submitLabel="Apply filters"
      />
    </section>
  )
}
