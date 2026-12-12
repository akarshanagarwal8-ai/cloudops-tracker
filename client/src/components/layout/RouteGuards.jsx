import { motion, MotionConfig, useReducedMotion } from 'framer-motion'
import { LogOut, RotateCw } from 'lucide-react'
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/Button.jsx'
import { Spinner } from '@/components/ui/Feedback.jsx'
import { useAuth } from '@/features/auth/useAuth.js'
import { safePostLoginDestination } from '@/lib/navigation.js'

function RouteLoading() {
  return (
    <main className="route-loading">
      <Spinner label="Restoring your session" />
      <p>Checking your secure session...</p>
    </main>
  )
}

function SessionUnavailable() {
  const { user, verifySession, logout } = useAuth()
  const reduceMotion = useReducedMotion()

  return (
    <MotionConfig reducedMotion="user">
      <motion.main
        className="session-unavailable"
        initial={reduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <span className="session-unavailable__mark"><RotateCw size={20} aria-hidden="true" /></span>
        <p className="auth-eyebrow">Session verification</p>
        <h1>We could not reach the service.</h1>
        <p>
          {user?.email ? `Your saved session for ${user.email} is still on this tab. ` : ''}
          We will keep it while you retry. If it has expired, you will be asked to sign in again.
        </p>
        <div className="session-unavailable__actions">
          <Button onClick={() => void verifySession()}>Retry verification</Button>
          <Button variant="ghost" onClick={logout}><LogOut size={15} />Sign out</Button>
        </div>
      </motion.main>
    </MotionConfig>
  )
}

export function RootRedirect() {
  const { status } = useAuth()
  if (status === 'restoring') return <RouteLoading />
  return <Navigate to={status === 'unauthenticated' ? '/login' : '/dashboard'} replace />
}

export function GuestOnlyRoute() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'restoring') return <RouteLoading />
  if (status === 'authenticated') {
    return <Navigate to={safePostLoginDestination(location.state?.from)} replace />
  }
  return <Outlet />
}

export function ProtectedRoute() {
  const { status, sessionPersistence } = useAuth()
  const location = useLocation()
  if (status === 'restoring') return <RouteLoading />
  if (status === 'unavailable') return <SessionUnavailable />
  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}${location.hash}` }} />
  }
  return (
    <>
      {!sessionPersistence && (
        <div className="session-notice" role="status" aria-live="polite">
          Your session is active in this tab, but browser storage is unavailable. Refreshing this page may end your session.
        </div>
      )}
      <Outlet />
    </>
  )
}

export function NotFoundPage() {
  const { status } = useAuth()
  const target = status === 'authenticated' ? '/dashboard' : '/login'
  return (
    <main className="route-loading">
      <h1>Page not found</h1>
      <p>The address may be out of date or unavailable.</p>
      <Link className="button button--outline button--md route-not-found__link" to={target}>Continue</Link>
    </main>
  )
}

export { RouteLoading }
