import { useEffect } from 'react'
import { Map, Marker, useMap } from '@vis.gl/react-google-maps'

/** Reasonable default center (geographic center of Pakistan) for a blank form. */
const PAKISTAN_CENTER = { lat: 30.3753, lng: 69.3451 } as const

export interface MapPickerProps {
  /** Current latitude, or null when unset (no marker, don't fake a position). */
  latitude: number | null
  longitude: number | null
  /** Provide to make the map interactive; omit for a read-only display map. */
  onChange?: (coords: { lat: number; lng: number }) => void
  disabled?: boolean
}

/**
 * Pan the map to follow the marker when coordinates change externally (e.g. the
 * user edits the latitude/longitude inputs). Rendered inside <Map>, so useMap()
 * resolves. It never fights the user — it only reacts to coordinate changes.
 */
function RecenterController({
  position,
}: {
  position: { lat: number; lng: number } | null
}) {
  const map = useMap()
  useEffect(() => {
    if (map && position) map.panTo(position)
  }, [map, position])
  return null
}

/** Round to ~1 m precision so coordinate inputs stay tidy. */
const round = (n: number) => Number(n.toFixed(6))

/**
 * Google Maps location picker. The canonical coordinate state lives in the
 * parent form (React Hook Form) — this component is fully controlled via
 * `latitude`/`longitude` and reports changes through `onChange`, so there is
 * never a second, unsynchronized copy of the coordinates.
 *
 * No-key behavior: when VITE_GOOGLE_MAPS_API_KEY is absent the map is replaced
 * by a clear, theme-aware notice. The parent's manual latitude/longitude inputs
 * remain the source of truth, so the form is still fully usable and submittable.
 */
export function MapPicker({
  latitude,
  longitude,
  onChange,
  disabled = false,
}: MapPickerProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim()
  const interactive = typeof onChange === 'function' && !disabled

  const hasPosition =
    latitude !== null &&
    longitude !== null &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude)
  const position = hasPosition ? { lat: latitude, lng: longitude } : null

  if (!apiKey) {
    return (
      <div
        role="note"
        className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600 dark:border-slate-600 dark:bg-slate-800/60 dark:text-slate-300"
      >
        <p className="font-medium text-slate-700 dark:text-slate-200">
          Map unavailable
        </p>
        <p className="mt-1">
          The interactive map needs a Google Maps API key
          (VITE_GOOGLE_MAPS_API_KEY). You can still set the location by entering
          latitude and longitude below.
        </p>
      </div>
    )
  }

  return (
    <div className="h-72 w-full overflow-hidden rounded-lg border border-slate-300 dark:border-slate-600">
      <Map
        defaultCenter={position ?? PAKISTAN_CENTER}
        defaultZoom={position ? 14 : 5}
        gestureHandling="greedy"
        disableDefaultUI={false}
        style={{ width: '100%', height: '100%' }}
        onClick={
          interactive
            ? (event) => {
                const latLng = event.detail.latLng
                if (latLng) onChange({ lat: round(latLng.lat), lng: round(latLng.lng) })
              }
            : undefined
        }
      >
        {position ? (
          <Marker
            position={position}
            draggable={interactive}
            onDragEnd={
              interactive
                ? (event) => {
                    const latLng = event.latLng
                    if (latLng)
                      onChange({ lat: round(latLng.lat()), lng: round(latLng.lng()) })
                  }
                : undefined
            }
          />
        ) : null}
        <RecenterController position={position} />
      </Map>
    </div>
  )
}
