import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './authContext'
import { Checking } from './Checking'

/** Layout route for pages that need a signed-in user; others go to sign in and come back. */
export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'checking') return <Checking />
  if (status !== 'signedIn') {
    const next = location.pathname + location.search + location.hash
    return <Navigate to={`/sign-in?next=${encodeURIComponent(next)}`} replace />
  }
  return <Outlet />
}
