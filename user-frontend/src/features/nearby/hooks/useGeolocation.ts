import { useCallback, useEffect, useRef, useState } from 'react'
import { isGeolocationSupported, isInsecureContext } from '../lib/geoSupport'
import type { Coordinates } from '../types/nearby'

export type GeolocationStatus =
  | 'idle'
  | 'requesting'
  | 'success'
  | 'permission-denied'
  | 'position-unavailable'
  | 'timeout'
  | 'unsupported'
  | 'insecure-context'
  | 'unexpected-error'

export interface GeolocationState {
  status: GeolocationStatus
  coordinates: Coordinates | null
}

export interface UseGeolocationResult extends GeolocationState {
  /** Ask the browser for the current position (also used to retry/refresh). */
  request: () => void
  isRequesting: boolean
}

// Per the phase brief: low accuracy (city-level is enough for nearby),
// 10s timeout, and a 60s cache so a quick refresh doesn't re-prompt.
const GEO_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 10000,
  maximumAge: 60000,
}

function statusForError(code: number): GeolocationStatus {
  if (code === 1) return 'permission-denied'
  if (code === 2) return 'position-unavailable'
  if (code === 3) return 'timeout'
  return 'unexpected-error'
}

/**
 * Browser geolocation as an explicit state machine. It NEVER requests a location
 * on mount — only when `request()` is called (button / retry). Insecure
 * non-localhost contexts and unsupported browsers short-circuit without ever
 * calling the API, so the page never hangs in a loading state.
 */
export function useGeolocation(): UseGeolocationResult {
  const [state, setState] = useState<GeolocationState>({
    status: 'idle',
    coordinates: null,
  })
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const request = useCallback(() => {
    if (isInsecureContext()) {
      setState({ status: 'insecure-context', coordinates: null })
      return
    }
    if (!isGeolocationSupported()) {
      setState({ status: 'unsupported', coordinates: null })
      return
    }

    setState((prev) => ({ status: 'requesting', coordinates: prev.coordinates }))

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!mountedRef.current) return
        setState({
          status: 'success',
          coordinates: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          },
        })
      },
      (error) => {
        if (!mountedRef.current) return
        setState((prev) => ({
          status: statusForError(error.code),
          coordinates: prev.coordinates,
        }))
      },
      GEO_OPTIONS,
    )
  }, [])

  return {
    ...state,
    request,
    isRequesting: state.status === 'requesting',
  }
}
