import { RADIUS_OPTIONS } from '../lib/radius'

interface RadiusSelectorProps {
  value: number
  onChange: (value: number) => void
  disabled?: boolean
}

/** Simple search-radius dropdown, capped at the backend maximum (50 km). */
export function RadiusSelector({ value, onChange, disabled }: RadiusSelectorProps) {
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor="nearby-radius"
        className="text-sm font-medium text-slate-700 dark:text-slate-200"
      >
        Search radius
      </label>
      <select
        id="nearby-radius"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
      >
        {RADIUS_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}
