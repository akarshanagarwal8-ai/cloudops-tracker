import { useCallback, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { AppHeader } from '@/components/layout/AppHeader.jsx'
import { MobileNavDrawer } from '@/components/layout/MobileNavDrawer.jsx'
import { COLLAPSE_KEY, Sidebar } from '@/components/layout/Sidebar.jsx'
import { PageHeader } from '@/components/ui/PageHeader.jsx'

const pages = {
  '/dashboard': {
    title: 'Dashboard',
    description: 'A live, owner-scoped view of your cloud incident workload.',
    breadcrumbs: [{ label: 'Workspace', to: '/dashboard' }, { label: 'Dashboard' }],
    showPageHeader: false,
  },
  '/incidents': {
    title: 'Incidents',
    description: 'The incident workspace is planned for Task 3.5; no incident actions are available yet.',
    breadcrumbs: [{ label: 'Workspace', to: '/dashboard' }, { label: 'Incidents' }],
  },
}

const incidentDetailPage = {
  title: 'Incident details',
  breadcrumbs: [
    { label: 'Workspace', to: '/dashboard' },
    { label: 'Incidents', to: '/incidents' },
    { label: 'Incident details' },
  ],
  showPageHeader: false,
}

export function AppShell() {
  const { pathname } = useLocation()
  const page = pages[pathname] ?? (pathname.startsWith('/incidents/') ? incidentDetailPage : pages['/dashboard'])
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(COLLAPSE_KEY) === 'true'
    } catch {
      return false
    }
  })
  const [drawerOpen, setDrawerOpen] = useState(false)
  const menuButtonRef = useRef(null)
  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  const toggleSidebar = () => {
    setCollapsed((current) => {
      const next = !current
      try {
        window.localStorage.setItem(COLLAPSE_KEY, String(next))
      } catch {
        // Keep the current preference for this app session if storage is unavailable.
      }
      return next
    })
  }

  return (
    <div className={`application-shell${collapsed ? ' application-shell--collapsed' : ''}`}>
      <a className="skip-to-content" href="#main-content">Skip to content</a>
      <Sidebar collapsed={collapsed} onToggle={toggleSidebar} />
      <div className="application-shell__workspace">
        <AppHeader
          title={page.title}
          breadcrumbs={page.breadcrumbs}
          onOpenNavigation={() => setDrawerOpen(true)}
          menuButtonRef={menuButtonRef}
          navigationOpen={drawerOpen}
        />
        <main className="application-shell__main" id="main-content" tabIndex={-1}>
          <div className="application-shell__content">
            {page.showPageHeader !== false && (
              <PageHeader title={page.title} description={page.description} actions={page.actions} />
            )}
            <Outlet />
          </div>
        </main>
      </div>
      <MobileNavDrawer
        open={drawerOpen}
        onClose={closeDrawer}
        returnFocusRef={menuButtonRef}
      />
    </div>
  )
}
