import { ChevronLeft, ChevronRight, Cloud, LayoutDashboard, Siren } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { classNames } from '@/lib/classNames.js'

const COLLAPSE_KEY = 'cloudops-sidebar-collapsed'
const navigation = [
  { to: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard, end: true },
  { to: '/incidents', label: 'Incidents', Icon: Siren },
]

export function Sidebar({ collapsed = false, onToggle, mobile = false, onNavigate }) {
  const isCollapsed = mobile ? false : collapsed

  return (
    <aside
      className={classNames('app-sidebar', isCollapsed && 'app-sidebar--collapsed', mobile && 'app-sidebar--mobile')}
      aria-label={mobile ? 'Mobile primary navigation' : 'Primary navigation'}
    >
      <NavLink className="app-brand" to="/dashboard" aria-label="CloudOps Tracker" onClick={onNavigate}>
        <span className="app-brand__mark"><Cloud size={19} aria-hidden="true" /></span>
        {!isCollapsed && <span className="app-brand__name">CloudOps <span>Tracker</span></span>}
      </NavLink>

      {!isCollapsed && (
        <div className="app-workspace" title="Operations workspace">
          <span className="app-workspace__mark" aria-hidden="true">O</span>
          <span className="app-workspace__copy"><strong>Operations</strong><small>Workspace</small></span>
        </div>
      )}

      <p className="app-sidebar__section">{isCollapsed ? 'Navigate' : 'WORKSPACE'}</p>
      <nav className="app-nav" aria-label="Workspace">
        {navigation.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={isCollapsed ? label : undefined}
            aria-label={label}
            onClick={onNavigate}
            className={({ isActive }) => classNames('app-nav__link', isActive && 'app-nav__link--active')}
          >
            <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
            {!isCollapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>

      {!mobile && (
        <div className="app-sidebar__footer">
          <button
            className="app-sidebar__collapse"
            type="button"
            onClick={onToggle}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-pressed={isCollapsed}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight size={17} aria-hidden="true" /> : <ChevronLeft size={17} aria-hidden="true" />}
            {!isCollapsed && <span>Collapse sidebar</span>}
          </button>
          {!isCollapsed && <p className="app-sidebar__version">CloudOps Tracker</p>}
        </div>
      )}
    </aside>
  )
}

export { COLLAPSE_KEY }
