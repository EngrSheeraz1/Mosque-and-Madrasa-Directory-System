import { Outlet } from 'react-router-dom'
import { Layout } from '../shared/components/Layout'
import { DarkModeToggle } from '../features/theme'

/**
 * App-level layout wrapper used as the router's layout route. It composes the
 * shared `Layout` and injects the feature-owned `DarkModeToggle` into the
 * navbar's action slot — keeping `shared/` free of feature imports (§3.4).
 */
export function AppLayout() {
  return (
    <Layout navActions={<DarkModeToggle />}>
      <Outlet />
    </Layout>
  )
}
