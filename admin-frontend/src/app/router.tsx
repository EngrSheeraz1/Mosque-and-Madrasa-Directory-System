import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
// Features are consumed ONLY through their public barrels (§3.4).
// Do not deep-import guards/pages from feature internals.
//
// Guards + login stay EAGER (small, needed to decide every navigation). The
// authenticated feature pages are route-split via React.lazy so the login /
// initial payload no longer bundles the Google Maps components, the mosque
// form, or the gallery UI — those load on demand (Suspense boundary lives in
// AdminLayout, around the page Outlet). Dynamic imports still go through each
// feature's public barrel (no deep imports), so each barrel is one chunk.
import { GuestRoute, LoginPage, ProtectedRoute } from '../features/auth'
import { AdminShell } from './AdminShell'

const DashboardPage = lazy(() =>
  import('../features/dashboard').then((m) => ({ default: m.DashboardPage })),
)
const MosqueListPage = lazy(() =>
  import('../features/mosques').then((m) => ({ default: m.MosqueListPage })),
)
const MosqueCreatePage = lazy(() =>
  import('../features/mosques').then((m) => ({ default: m.MosqueCreatePage })),
)
const MosqueEditPage = lazy(() =>
  import('../features/mosques').then((m) => ({ default: m.MosqueEditPage })),
)
const MosqueViewPage = lazy(() =>
  import('../features/mosques').then((m) => ({ default: m.MosqueViewPage })),
)
const GalleryManagePage = lazy(() =>
  import('../features/gallery').then((m) => ({ default: m.GalleryManagePage })),
)
const GalleryOverviewPage = lazy(() =>
  import('../features/gallery').then((m) => ({ default: m.GalleryOverviewPage })),
)

/**
 * Route table.
 *   /login                (guest)     -> login page; redirects to dashboard if authed
 *   /                     (protected) -> AdminLayout shell + dashboard stats
 *   /mosques              (protected) -> mosque list with search/filter/pagination
 *   /mosques/new          (protected) -> create form
 *   /mosques/:id          (protected) -> read-only view
 *   /mosques/:id/edit     (protected) -> edit form
 *   /mosques/:id/gallery  (protected) -> gallery management
 *   *                                 -> send everything else to the root (guarded)
 *
 * `/mosques/new` is declared before `/mosques/:id` so the static segment is never
 * captured as an id (React Router also ranks static above dynamic regardless).
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AdminShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/mosques" element={<MosqueListPage />} />
          <Route path="/gallery" element={<GalleryOverviewPage />} />
          <Route path="/mosques/new" element={<MosqueCreatePage />} />
          <Route path="/mosques/:id" element={<MosqueViewPage />} />
          <Route path="/mosques/:id/edit" element={<MosqueEditPage />} />
          <Route
            path="/mosques/:id/gallery"
            element={<GalleryManagePage />}
          />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
