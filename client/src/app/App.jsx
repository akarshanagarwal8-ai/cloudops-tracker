import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthLayout } from '@/components/layout/AuthLayout.jsx'
import { AppShell } from '@/components/layout/AppShell.jsx'
import { GuestOnlyRoute, NotFoundPage, ProtectedRoute, RootRedirect } from '@/components/layout/RouteGuards.jsx'
import { AuthProvider } from '@/features/auth/AuthProvider.jsx'
import { ThemeProvider } from '@/app/ThemeProvider.jsx'

const LoginPage = lazy(() => import('@/features/auth/AuthPages.jsx').then((module) => ({ default: module.LoginPage })))
const RegistrationPage = lazy(() => import('@/features/auth/AuthPages.jsx').then((module) => ({ default: module.RegistrationPage })))
const DashboardPage = lazy(() => import('@/pages/DashboardPage.jsx').then((module) => ({ default: module.DashboardPage })))
const IncidentsPage = lazy(() => import('@/pages/IncidentsPage.jsx').then((module) => ({ default: module.IncidentsPage })))
const IncidentDetailsPage = lazy(() => import('@/pages/IncidentDetailsPage.jsx').then((module) => ({ default: module.IncidentDetailsPage })))

function RouteLoading() {
  return <main className="route-loading" role="status" aria-live="polite"><span className="route-loading__mark" aria-hidden="true" />Loading CloudOps Tracker</main>
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteLoading />}>
            <Routes>
              <Route path="/" element={<RootRedirect />} />
              <Route element={<GuestOnlyRoute />}>
                <Route element={<AuthLayout />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegistrationPage />} />
                </Route>
              </Route>
              <Route element={<ProtectedRoute />}>
                <Route element={<AppShell />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/incidents" element={<IncidentsPage />} />
                  <Route path="/incidents/:id" element={<IncidentDetailsPage />} />
                </Route>
              </Route>
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}
