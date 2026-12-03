import type { FieldErrors, UseFormRegister } from 'react-hook-form'
import type { MosqueFormValues } from '../types/mosqueForm'

const TIMINGS: {
  name: keyof MosqueFormValues['prayerTimings']
  label: string
}[] = [
  { name: 'fajr', label: 'Fajr' },
  { name: 'zuhr', label: 'Zuhr' },
  { name: 'asr', label: 'Asr' },
  { name: 'maghrib', label: 'Maghrib' },
  { name: 'isha', label: 'Isha' },
  { name: 'jumuah', label: "Jumu'ah" },
]

interface PrayerTimingsFieldsProps {
  register: UseFormRegister<MosqueFormValues>
  errors?: FieldErrors<MosqueFormValues>['prayerTimings']
  disabled?: boolean
}

const inputClass =
  'w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100'

/**
 * All six prayer timings — every one is mandatory. Values are free text (e.g.
 * "After Zuhr"), so no time-format constraint is imposed here or in the schema.
 */
export function PrayerTimingsFields({
  register,
  errors,
  disabled = false,
}: PrayerTimingsFieldsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {TIMINGS.map(({ name, label }) => {
        const id = `timing-${name}`
        const error = errors?.[name]?.message
        const errorId = `${id}-error`
        return (
          <div key={name} className="flex flex-col gap-1">
            <label
              htmlFor={id}
              className="text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              {label} <span className="text-red-600">*</span>
            </label>
            <input
              id={id}
              type="text"
              disabled={disabled}
              placeholder="e.g. 05:15 or After Zuhr"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              className={inputClass}
              {...register(`prayerTimings.${name}`)}
            />
            {error ? (
              <p id={errorId} role="alert" className="text-xs text-red-600">
                {error}
              </p>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
