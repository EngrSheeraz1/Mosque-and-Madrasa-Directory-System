export interface MosqueSearchValues {
  q?: string
  city?: string
  area?: string
}

/**
 * Trim the three search fields and drop empty ones, producing a plain record
 * suitable for `URLSearchParams` / `createSearchParams`. Empty inputs are never
 * emitted, so the resulting URL only carries meaningful filters.
 */
export function toMosqueSearchParams(
  values: MosqueSearchValues,
): Record<string, string> {
  const out: Record<string, string> = {}
  const q = values.q?.trim()
  const city = values.city?.trim()
  const area = values.area?.trim()
  if (q) out.q = q
  if (city) out.city = city
  if (area) out.area = area
  return out
}
