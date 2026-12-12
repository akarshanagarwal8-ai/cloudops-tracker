import { ChevronDown, ChevronRight, LogOut, Menu } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ThemeToggle } from '@/components/ui/ThemeToggle.jsx'
import { DropdownMenu, DropdownMenuItem } from '@/components/ui/DropdownMenu.jsx'
import { useAuth } from '@/features/auth/useAuth.js'

function initialsFor(name = '', email = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return email.trim().slice(0, 1).toUpperCase() || '?'
  return `${parts[0][0]}${parts.length > 1 ? parts.at(-1)[0] : ''}`.toUpperCase()
}

function ProfileMenu() {
  const { user, logout } = useAuth()
  const name = user?.name || 'Account'
  const email = user?.email || ''

  return (
    <DropdownMenu
      className="profile-menu"
      label={`Open user menu for ${name}`}
      trigger={(
        <>
          <span className="profile-menu__avatar" aria-hidden="true">{initialsFor(name, email)}</span>
          <span className="profile-menu__trigger-copy"><strong>{name}</strong><small>{email}</small></span>
          <ChevronDown className="profile-menu__chevron" size={15} aria-hidden="true" />
        </>
      )}
    >
      <div className="profile-menu__identity" role="none">
        <span>Signed in as</span>
        <strong>{name}</strong>
        <small>{email}</small>
      </div>
      <div className="dropdown-menu__separator" role="separator" />
      <DropdownMenuItem icon={<LogOut size={16} aria-hidden="true" />} onClick={logout} className="dropdown-menu__item--danger">
        Sign out
      </DropdownMenuItem>
    </DropdownMenu>
  )
}

export function AppHeader({ title, breadcrumbs, onOpenNavigation, menuButtonRef, navigationOpen }) {
  return (
    <header className="app-header">
      <div className="app-header__leading">
        <button
          ref={menuButtonRef}
          type="button"
          className="app-header__menu-button"
          aria-label="Open navigation"
          aria-expanded={navigationOpen}
          aria-controls="primary-navigation-drawer"
          onClick={onOpenNavigation}
        >
          <Menu size={19} aria-hidden="true" />
        </button>
        <nav className="app-breadcrumbs" aria-label="Breadcrumb">
          {breadcrumbs.map((crumb, index) => (
            <span className="app-breadcrumbs__part" key={`${crumb.label}-${index}`}>
              {index > 0 && <ChevronRight size={13} aria-hidden="true" />}
              {crumb.to && index < breadcrumbs.length - 1
                ? <Link to={crumb.to}>{crumb.label}</Link>
                : <span aria-current="page">{crumb.label}</span>}
            </span>
          ))}
        </nav>
        <span className="app-header__mobile-title">{title}</span>
      </div>
      <div className="app-header__actions">
        <ThemeToggle />
        <span className="app-header__divider" aria-hidden="true" />
        <ProfileMenu />
      </div>
    </header>
  )
}
