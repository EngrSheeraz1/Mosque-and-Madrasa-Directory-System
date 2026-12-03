import { act, renderHook } from '@testing-library/react'
import { useGeolocation } from './hooks/useGeolocation'
import * as geoSupport from './lib/geoSupport'

type SuccessCb = PositionCallback
type ErrorCb = PositionErrorCallback

function position(latitude: number, longitude: number): GeolocationPosition {
  return { coords: { latitude, longitude } } as unknown as GeolocationPosition
}

function geoError(code: number): GeolocationPositionError {
  return { code } as unknown as GeolocationPositionError
}

/** Install a fake `navigator.geolocation` and return its getCurrentPosition mock. */
function installGeolocation() {
  const getCurrentPosition = vi.fn()
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition },
  })
  return getCurrentPosition
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'geolocation')
  vi.restoreAllMocks()
})

describe('useGeolocation', () => {
  it('starts idle and does not request location automatically', () => {
    const getCurrentPosition = installGeolocation()
    const { result } = renderHook(() => useGeolocation())
    expect(result.current.status).toBe('idle')
    expect(result.current.coordinates).toBeNull()
    expect(getCurrentPosition).not.toHaveBeenCalled()
  })

  it('stores latitude and longitude on success', () => {
    const getCurrentPosition = installGeolocation()
    getCurrentPosition.mockImplementation((success: SuccessCb) => {
      success(position(33.68, 73.05))
    })
    const { result } = renderHook(() => useGeolocation())
    act(() => result.current.request())
    expect(result.current.status).toBe('success')
    expect(result.current.coordinates).toEqual({
      latitude: 33.68,
      longitude: 73.05,
    })
  })

  it('maps error code 1 to permission-denied', () => {
    const getCurrentPosition = installGeolocation()
    getCurrentPosition.mockImplementation((_s: SuccessCb, error: ErrorCb) => {
      error(geoError(1))
    })
    const { result } = renderHook(() => useGeolocation())
    act(() => result.current.request())
    expect(result.current.status).toBe('permission-denied')
  })

  it('maps error code 2 to position-unavailable', () => {
    const getCurrentPosition = installGeolocation()
    getCurrentPosition.mockImplementation((_s: SuccessCb, error: ErrorCb) => {
      error(geoError(2))
    })
    const { result } = renderHook(() => useGeolocation())
    act(() => result.current.request())
    expect(result.current.status).toBe('position-unavailable')
  })

  it('maps error code 3 to timeout', () => {
    const getCurrentPosition = installGeolocation()
    getCurrentPosition.mockImplementation((_s: SuccessCb, error: ErrorCb) => {
      error(geoError(3))
    })
    const { result } = renderHook(() => useGeolocation())
    act(() => result.current.request())
    expect(result.current.status).toBe('timeout')
  })

  it('reports unsupported when the Geolocation API is missing', () => {
    // No geolocation installed → navigator.geolocation is undefined.
    const { result } = renderHook(() => useGeolocation())
    act(() => result.current.request())
    expect(result.current.status).toBe('unsupported')
  })

  it('reports insecure-context in an insecure, non-localhost context', () => {
    vi.spyOn(geoSupport, 'isInsecureContext').mockReturnValue(true)
    const getCurrentPosition = installGeolocation()
    const { result } = renderHook(() => useGeolocation())
    act(() => result.current.request())
    expect(result.current.status).toBe('insecure-context')
    expect(getCurrentPosition).not.toHaveBeenCalled()
  })

  it('retries geolocation after a recoverable failure', () => {
    const getCurrentPosition = installGeolocation()
    getCurrentPosition
      .mockImplementationOnce((_s: SuccessCb, error: ErrorCb) =>
        error(geoError(3)),
      )
      .mockImplementationOnce((success: SuccessCb) =>
        success(position(1, 2)),
      )
    const { result } = renderHook(() => useGeolocation())
    act(() => result.current.request())
    expect(result.current.status).toBe('timeout')
    act(() => result.current.request())
    expect(result.current.status).toBe('success')
    expect(getCurrentPosition).toHaveBeenCalledTimes(2)
  })

  it('does not update state after unmount', () => {
    let successCb: SuccessCb | undefined
    const getCurrentPosition = installGeolocation()
    getCurrentPosition.mockImplementation((success: SuccessCb) => {
      successCb = success
    })
    const { result, unmount } = renderHook(() => useGeolocation())
    act(() => result.current.request())
    expect(result.current.status).toBe('requesting')
    unmount()
    expect(() => successCb?.(position(1, 2))).not.toThrow()
  })
})
