/**
 * Geolocation environment detection, isolated in one module so the page/hook
 * logic stays testable (tests can spy these instead of fighting jsdom's global
 * location / secure-context values).
 */

export function isLocalhostHost(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname === '[::1]'
  )
}

/** Whether the browser exposes the Geolocation API. */
export function isGeolocationSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.geolocation !== 'undefined' &&
    typeof navigator.geolocation.getCurrentPosition === 'function'
  )
}

/**
 * True when the page is in an insecure context that is NOT localhost. Browsers
 * treat `http://localhost` as secure for development, so it is allowed; any
 * other non-HTTPS origin blocks geolocation and must show the HTTPS message.
 */
export function isInsecureContext(): boolean {
  if (typeof window === 'undefined') return false
  if (window.isSecureContext) return false
  return !isLocalhostHost(window.location.hostname)
}
