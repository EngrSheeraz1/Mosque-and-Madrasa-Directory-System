import { AppProviders } from './providers'
import { AppRoutes } from './router'
import { AuthBridge, AuthInitGate } from '../features/auth'

/**
 * Root composition:
 *   providers (Query + Maps + Router)
 *     └─ AuthBridge      : connects the 401 interceptor to router navigation
 *     └─ AuthInitGate    : one-time `/me` hydrate; blocks routes until checked
 *          └─ AppRoutes  : login + protected shell
 */
export default function App() {
  return (
    <AppProviders>
      <AuthBridge />
      <AuthInitGate>
        <AppRoutes />
      </AuthInitGate>
    </AppProviders>
  )
}
