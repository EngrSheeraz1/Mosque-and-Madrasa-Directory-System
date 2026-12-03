import { Map, Marker } from '@vis.gl/react-google-maps'
import { hasGoogleMapsKey } from '../../../shared/lib/env'
import { coordinatesToLatLng } from '../lib/geo'

interface MosqueMapProps {
  /** GeoJSON `[longitude, latitude]` from the mosque document. */
  coordinates: [number, number]
  /** Accessible label / marker title (e.g. the mosque name). */
  title: string
}

/**
 * In-app Google Map with a single marker at the mosque's location.
 *
 * When no Google Maps key is configured we render a clear fallback instead of a
 * blank or crashing map (the `APIProvider` is not mounted in that case). The
 * `[lng, lat]` → `{ lat, lng }` conversion goes through `coordinatesToLatLng`.
 */
export function MosqueMap({ coordinates, title }: MosqueMapProps) {
  const position = coordinatesToLatLng(coordinates)

  if (!hasGoogleMapsKey) {
    return (
      <div
        role="note"
        className="flex h-64 w-full items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center dark:border-slate-700 dark:bg-slate-800/40 sm:h-80"
      >
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Map unavailable until a Google Maps API key is configured.
        </p>
      </div>
    )
  }

  return (
    <div
      role="group"
      aria-label={`Map showing the location of ${title}`}
      className="h-64 w-full overflow-hidden rounded-lg sm:h-80"
    >
      <Map
        defaultCenter={position}
        defaultZoom={15}
        gestureHandling="cooperative"
        disableDefaultUI={false}
        style={{ width: '100%', height: '100%' }}
      >
        <Marker position={position} title={title} />
      </Map>
    </div>
  )
}
