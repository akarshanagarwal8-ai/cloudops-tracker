import { Outlet } from 'react-router-dom'
import { Cloud, PanelLeftClose, Sparkles } from 'lucide-react'
import { ThemeToggle } from '@/components/ui/ThemeToggle.jsx'

export function PreviewLayout() {
  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Primary navigation">
        <a className="brand" href="/" aria-label="CloudOps Tracker home">
          <span className="brand__mark"><Cloud size={20} aria-hidden="true" /></span>
          <span className="brand__name">CloudOps <span>Tracker</span></span>
        </a>

        <div className="workspace-switcher">
          <span className="workspace-switcher__avatar">C</span>
          <span className="workspace-switcher__copy">
            <span className="workspace-switcher__name">CloudOps workspace</span>
            <span className="workspace-switcher__meta">Design foundation</span>
          </span>
          <PanelLeftClose size={15} className="workspace-switcher__chevron" aria-hidden="true" />
        </div>

        <div className="sidebar__section-label">Workspace</div>
        <nav className="sidebar-nav">
          <a className="sidebar-nav__item sidebar-nav__item--active" href="/" aria-current="page">
            <Sparkles size={17} aria-hidden="true" />
            <span>UI foundation</span>
            <span className="sidebar-nav__count">3.1</span>
          </a>
        </nav>

        <div className="sidebar__spacer" />
        <div className="sidebar-note">
          <span className="sidebar-note__indicator" />
          <span>Development preview</span>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="topbar__context">
            <span className="topbar__context-muted">CloudOps Tracker</span>
            <span className="topbar__separator">/</span>
            <span>Foundation</span>
          </div>
          <div className="topbar__actions">
            <span className="preview-chip"><span />Development preview</span>
            <ThemeToggle />
          </div>
        </header>
        <main className="page-content" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
