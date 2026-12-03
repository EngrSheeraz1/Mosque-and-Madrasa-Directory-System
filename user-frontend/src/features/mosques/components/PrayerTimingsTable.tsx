import type { Mosque } from '../types/mosque'

type PrayerTimings = Mosque['prayerTimings']

const ROWS: ReadonlyArray<readonly [string, keyof PrayerTimings]> = [
  ['Fajr', 'fajr'],
  ['Zuhr', 'zuhr'],
  ['Asr', 'asr'],
  ['Maghrib', 'maghrib'],
  ['Isha', 'isha'],
  ['Jumuah', 'jumuah'],
]

interface PrayerTimingsTableProps {
  timings: PrayerTimings
}

/** Renders all six mandatory prayer timings as a semantic table. */
export function PrayerTimingsTable({ timings }: PrayerTimingsTableProps) {
  return (
    <table className="w-full overflow-hidden rounded-lg border border-slate-200 text-left text-sm dark:border-slate-800">
      <caption className="sr-only">Prayer timings</caption>
      <thead className="bg-slate-50 dark:bg-slate-800/60">
        <tr>
          <th scope="col" className="px-4 py-2 font-semibold text-slate-700 dark:text-slate-200">
            Prayer
          </th>
          <th scope="col" className="px-4 py-2 font-semibold text-slate-700 dark:text-slate-200">
            Time
          </th>
        </tr>
      </thead>
      <tbody>
        {ROWS.map(([label, key]) => (
          <tr key={key} className="border-t border-slate-200 dark:border-slate-800">
            <th
              scope="row"
              className="px-4 py-2 font-medium text-slate-700 dark:text-slate-200"
            >
              {label}
            </th>
            <td className="px-4 py-2 text-slate-600 dark:text-slate-300">
              {timings[key]}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
