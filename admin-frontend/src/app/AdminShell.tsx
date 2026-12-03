import { AdminLayout } from '../shared/components/AdminLayout'
import { useAuth } from '../features/auth'

/**
 * App-level composition that injects auth (logout) into the auth-agnostic shared
 * `AdminLayout`. This keeps the layout in `shared` free of any feature import
 * while still giving the shell a working logout control.
 */
export function AdminShell() {
  const { logout } = useAuth()

  return (
    <AdminLayout
      onLogout={() => logout.mutate()}
      logoutDisabled={logout.isPending}
    />
  )
}
