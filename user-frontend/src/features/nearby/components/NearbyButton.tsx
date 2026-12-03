import { Link } from 'react-router-dom'
import { ROUTES } from '../../../shared/constants/routes'

interface NearbyButtonProps {
  label?: string
}

/**
 * Navigates to the Nearby page. Phase 9 only routes there — the geolocation
 * flow itself is built in Phase 10. Exported via the nearby feature's public
 * `index.ts` and consumed by the mosques HomePage (PLAN.md §3.4).
 */
export function NearbyButton({ label = 'Find Nearby Mosques' }: NearbyButtonProps) {
  return (
    <Link
      to={ROUTES.nearby}
      className="inline-flex items-center gap-2 rounded-md border border-emerald-600 px-4 py-2 text-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
    >
      <span aria-hidden="true">📍</span>
      {label}
    </Link>
  )
}
