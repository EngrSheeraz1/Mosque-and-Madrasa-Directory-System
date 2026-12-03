import { useId } from 'react'

interface StatsCardProps {
  label: string
  value: number
}

/** A single dashboard metric. Renders `value` directly so 0 shows correctly. */
export function StatsCard({ label, value }: StatsCardProps) {
  const labelId = useId()
  return (
    <div
      role="group"
      aria-labelledby={labelId}
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900"
    >
      <h3
        id={labelId}
        className="text-sm font-medium text-slate-500 dark:text-slate-400"
      >
        {label}
      </h3>
      <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-100">
        {value}
      </p>
    </div>
  )
}
