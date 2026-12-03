import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getNearbyMosques, NEARBY_LIMIT } from '../api/nearby.api'
import type { Coordinates } from '../types/nearby'

interface UseNearbyMosquesOptions {
  coordinates: Coordinates | null
  maxDistance: number
  limit?: number
}

/**
 * Nearby mosques for a fixed set of coordinates + radius. Disabled until valid
 * coordinates exist, so it never fires with undefined lng/lat. The query key
 * includes coordinates + radius, so a radius change refetches while identical
 * coordinates+radius reuse the cache (no duplicate requests). `keepPreviousData`
 * keeps the current results visible while a new radius loads.
 */
export function useNearbyMosques({
  coordinates,
  maxDistance,
  limit = NEARBY_LIMIT,
}: UseNearbyMosquesOptions) {
  return useQuery({
    queryKey: [
      'nearbyMosques',
      coordinates
        ? {
            longitude: coordinates.longitude,
            latitude: coordinates.latitude,
            maxDistance,
            limit,
          }
        : null,
    ],
    queryFn: () =>
      getNearbyMosques({
        longitude: coordinates!.longitude,
        latitude: coordinates!.latitude,
        maxDistance,
        limit,
      }),
    enabled: Boolean(coordinates),
    placeholderData: keepPreviousData,
  })
}
