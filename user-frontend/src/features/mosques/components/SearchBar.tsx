import { useState } from 'react'
import type { FormEvent } from 'react'

export interface MosqueSearchValues {
  q: string
  city: string
  area: string
}

interface SearchBarProps {
  /** Seed values (e.g. from URL params). Remount (via `key`) to reset. */
  initialValues?: Partial<MosqueSearchValues>
  onSubmit: (values: MosqueSearchValues) => void
  submitLabel?: string
  /** When provided, a Clear button is shown. */
  onClear?: () => void
  /** Namespace for input ids so multiple bars never collide. */
  idPrefix?: string
}

const inputClass =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 dark:border-slate-700 dark:bg-slate-900 dark:text-white'
const labelClass =
  'mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200'

/**
 * The three-field mosque search form: name → `q`, city → `city`, area → `area`.
 * The three fields stay independent (never merged into one ambiguous value).
 */
export function SearchBar({
  initialValues,
  onSubmit,
  submitLabel = 'Search',
  onClear,
  idPrefix = 'search',
}: SearchBarProps) {
  const [q, setQ] = useState(initialValues?.q ?? '')
  const [city, setCity] = useState(initialValues?.city ?? '')
  const [area, setArea] = useState(initialValues?.area ?? '')

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit({ q, city, area })
  }

  return (
    <form
      role="search"
      aria-label="Search mosques"
      onSubmit={handleSubmit}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      <div>
        <label htmlFor={`${idPrefix}-q`} className={labelClass}>
          Mosque name
        </label>
        <input
          id={`${idPrefix}-q`}
          type="search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="e.g. Faisal Mosque"
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-city`} className={labelClass}>
          City
        </label>
        <input
          id={`${idPrefix}-city`}
          type="search"
          value={city}
          onChange={(event) => setCity(event.target.value)}
          placeholder="e.g. Islamabad"
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-area`} className={labelClass}>
          Area
        </label>
        <input
          id={`${idPrefix}-area`}
          type="search"
          value={area}
          onChange={(event) => setArea(event.target.value)}
          placeholder="e.g. F-8"
          className={inputClass}
        />
      </div>
      <div className="flex items-end gap-2">
        <button
          type="submit"
          className="inline-flex flex-1 items-center justify-center rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
        >
          {submitLabel}
        </button>
        {onClear ? (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center justify-center rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Clear
          </button>
        ) : null}
      </div>
    </form>
  )
}
