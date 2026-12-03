import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { LoadingSpinner } from './LoadingSpinner'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

interface AdminLayoutProps {
  onLogout?: () => void
  logoutDisabled?: boolean
}

/**
 * Responsive admin shell: sidebar + topbar + content outlet. It is auth-agnostic
 * — logout is delivered as a callback prop so this component (in `shared`) never
 * imports the auth feature.
 *
 * The Suspense boundary wraps only the page Outlet, so the sidebar + topbar stay
 * mounted while a route-split (lazy) feature page loads. Its fallback is the
 * shared, accessible LoadingSpinner (role="status").
 */
export function AdminLayout({ onLogout, logoutDisabled }: AdminLayoutProps) {
  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onLogout={onLogout} logoutDisabled={logoutDisabled} />
        <main className="flex-1 p-4 md:p-6">
          <Suspense fallback={<LoadingSpinner label="Loading…" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}
