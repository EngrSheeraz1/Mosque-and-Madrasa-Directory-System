import type { ReactNode } from 'react'
import { Navbar } from './Navbar'
import { Footer } from './Footer'

interface LayoutProps {
  children: ReactNode
  /**
   * Navbar action slot (e.g. dark-mode toggle). Passed down from the `app/`
   * layer so this shared component never depends on a feature (PLAN.md §3.4).
   */
  navActions?: ReactNode
}

/**
 * App chrome: a skip link, the top navbar, the main content landmark, and the
 * footer. Page content is passed as `children` (the router supplies an
 * `<Outlet/>` via the app-level layout wrapper).
 */
export function Layout({ children, navActions }: LayoutProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only rounded-md bg-emerald-600 px-3 py-2 text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
      >
        Skip to main content
      </a>
      <Navbar actions={navActions} />
      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8"
      >
        {children}
      </main>
      <Footer />
    </div>
  )
}
