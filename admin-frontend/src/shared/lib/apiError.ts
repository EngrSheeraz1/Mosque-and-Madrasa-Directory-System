import axios from 'axios'

/**
 * Extract the backend's `{ message }` from a failed request so the UI can show
 * the server's own wording (e.g. "Invalid email or password"). Falls back to the
 * provided default for non-Axios errors or a missing message.
 */
export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const message = (error.response?.data as { message?: unknown } | undefined)
      ?.message
    if (typeof message === 'string' && message.trim().length > 0) {
      return message
    }
  }
  return fallback
}

/** HTTP status of a failed request, or undefined for non-Axios/network errors. */
export function getApiErrorStatus(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined
}

/**
 * Best-effort extraction of per-field validation errors from a 400 response.
 * The backend returns `{ message, errors: [...] }`; the item shape is not part
 * of the frozen contract, so we tolerate the common variants
 * (`{ path|field|param, message|msg }`) and skip anything we cannot map. Keys
 * are dotted paths (e.g. `prayerTimings.fajr`) so callers can `setError` them.
 */
export function getApiFieldErrors(error: unknown): Record<string, string> {
  const out: Record<string, string> = {}
  if (!axios.isAxiosError(error)) return out
  const errors = (error.response?.data as { errors?: unknown } | undefined)
    ?.errors
  if (!Array.isArray(errors)) return out
  for (const item of errors) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    const rawPath = record.path ?? record.field ?? record.param
    const rawMessage = record.message ?? record.msg
    const key = Array.isArray(rawPath)
      ? rawPath.join('.')
      : typeof rawPath === 'string'
        ? rawPath
        : undefined
    if (key && typeof rawMessage === 'string' && rawMessage.trim().length > 0) {
      out[key] = rawMessage
    }
  }
  return out
}
