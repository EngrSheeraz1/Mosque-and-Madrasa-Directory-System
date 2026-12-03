import { Routes, Route } from 'react-router-dom'
import { HomePage, AllMosquesPage, MosqueDetailsPage } from '../features/mosques'
import { NearbyMosquesPage } from '../features/nearby'
import { NotFoundPage } from '../shared/components/NotFoundPage'
import { ROUTE_PATTERNS } from '../shared/constants/routes'
import { AppLayout } from './AppLayout'

/**
 * The route table. Feature pages are imported ONLY through each feature's
 * public `index.ts` barrel (PLAN.md §3.4) — never via deep internal paths.
 *
 * Placeholder pages in this phase; real pages arrive in Phases 9–10.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path={ROUTE_PATTERNS.home} element={<HomePage />} />
        <Route path={ROUTE_PATTERNS.mosques} element={<AllMosquesPage />} />
        <Route
          path={ROUTE_PATTERNS.mosqueDetails}
          element={<MosqueDetailsPage />}
        />
        <Route path={ROUTE_PATTERNS.nearby} element={<NearbyMosquesPage />} />
        <Route path={ROUTE_PATTERNS.notFound} element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
