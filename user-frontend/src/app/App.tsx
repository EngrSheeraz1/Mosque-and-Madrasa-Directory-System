import { AppProviders } from './providers'
import { AppRoutes } from './router'

/**
 * Application root: providers (Query + Maps + theme + Router) wrapping the
 * route table.
 */
export default function App() {
  return (
    <AppProviders>
      <AppRoutes />
    </AppProviders>
  )
}
