import type { ReactNode } from 'react'
import { formatDate } from '../../../shared/lib/formatDate'
import type { AdminMosque } from '../types/mosque'
import { MapPicker } from './MapPicker'

interface MosqueDetailsViewProps {
  mosque: AdminMosque
}

const cardClass =
  'flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900'
const sectionHeading =
  'text-base font-semibold text-slate-900 dark:text-slate-100'

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </dt>
      <dd className="text-sm text-slate-800 dark:text-slate-100">{children}</dd>
    </div>
  )
}

const TIMINGS: {
  name: keyof AdminMosque['prayerTimings']
  label: string
}[] = [
  { name: 'fajr', label: 'Fajr' },
  { name: 'zuhr', label: 'Zuhr' },
  { name: 'asr', label: 'Asr' },
  { name: 'maghrib', label: 'Maghrib' },
  { name: 'isha', label: 'Isha' },
  { name: 'jumuah', label: "Jumu'ah" },
]

/** Read-only presentation of a mosque for the admin view page. */
export function MosqueDetailsView({ mosque }: MosqueDetailsViewProps) {
  const [longitude, latitude] = mosque.location.coordinates

  return (
    <div className="flex flex-col gap-6">
      {/* Image + core info */}
      <section aria-labelledby="details-info" className={cardClass}>
        <h2 id="details-info" className={sectionHeading}>
          Mosque information
        </h2>
        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="flex h-40 w-40 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
            {mosque.image?.url ? (
              <img
                src={mosque.image.url}
                alt={mosque.mosqueName}
                className="h-full w-full object-cover"
              />
            ) : (
              <span
                role="img"
                aria-label="No image"
                className="text-xs text-slate-400"
              >
                No image
              </span>
            )}
          </div>
          <dl className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
            <Detail label="Imam">{mosque.imamName}</Detail>
            <Detail label="Contact">{mosque.contactNumber}</Detail>
            <Detail label="Address">{mosque.address}</Detail>
            <Detail label="City">{mosque.city}</Detail>
            <Detail label="Area">{mosque.area}</Detail>
            {mosque.description ? (
              <div className="sm:col-span-2">
                <Detail label="Description">{mosque.description}</Detail>
              </div>
            ) : null}
          </dl>
        </div>
      </section>

      {/* Madrasa */}
      <section aria-labelledby="details-madrasa" className={cardClass}>
        <h2 id="details-madrasa" className={sectionHeading}>
          Madrasa
        </h2>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Detail label="Has madrasa">
            {mosque.hasMadrasa ? 'Yes' : 'No'}
          </Detail>
          {mosque.hasMadrasa && mosque.madrasaName ? (
            <Detail label="Madrasa name">{mosque.madrasaName}</Detail>
          ) : null}
        </dl>
      </section>

      {/* Prayer timings */}
      <section aria-labelledby="details-timings" className={cardClass}>
        <h2 id="details-timings" className={sectionHeading}>
          Prayer timings
        </h2>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {TIMINGS.map(({ name, label }) => (
            <Detail key={name} label={label}>
              {mosque.prayerTimings[name]}
            </Detail>
          ))}
        </dl>
      </section>

      {/* Location */}
      <section aria-labelledby="details-location" className={cardClass}>
        <h2 id="details-location" className={sectionHeading}>
          Location
        </h2>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Detail label="Latitude">{latitude}</Detail>
          <Detail label="Longitude">{longitude}</Detail>
        </dl>
        <MapPicker latitude={latitude} longitude={longitude} />
      </section>

      {/* Record metadata */}
      <section aria-labelledby="details-meta" className={cardClass}>
        <h2 id="details-meta" className={sectionHeading}>
          Record
        </h2>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Detail label="Created">{formatDate(mosque.createdAt)}</Detail>
          <Detail label="Last updated">{formatDate(mosque.updatedAt)}</Detail>
        </dl>
      </section>
    </div>
  )
}
