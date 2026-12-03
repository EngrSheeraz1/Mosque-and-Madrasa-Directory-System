/**
 * Format an ISO date string as a short, locale-stable label (e.g. "01 Jan 2026").
 * Pinned to en-GB so output is deterministic across environments/tests.
 */
export function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}
