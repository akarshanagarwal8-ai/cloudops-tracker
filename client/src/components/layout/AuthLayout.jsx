import { Link, Outlet } from 'react-router-dom'
import { ArrowRight, Cloud, ShieldCheck, Workflow } from 'lucide-react'
import { ThemeToggle } from '@/components/ui/ThemeToggle.jsx'

export function AuthLayout() {
  return (
    <div className="auth-shell">
      <aside className="auth-brand-panel" aria-label="About CloudOps Tracker">
        <Link className="auth-brand" to="/" aria-label="CloudOps Tracker home">
          <span className="auth-brand__mark"><Cloud size={20} aria-hidden="true" /></span>
          <span>CloudOps <span className="auth-brand__light">Tracker</span></span>
        </Link>

        <div className="auth-brand__content">
          <p className="auth-brand__eyebrow">Clarity for cloud operations</p>
          <h1>Keep every incident moving forward.</h1>
          <p className="auth-brand__description">
            Bring ownership, priority, and resolution history into one dependable workspace.
          </p>

          <div className="auth-principles">
            <div className="auth-principle">
              <span className="auth-principle__icon"><ShieldCheck size={17} aria-hidden="true" /></span>
              <span><strong>Clear ownership</strong><small>Keep each response accountable.</small></span>
              <ArrowRight size={15} aria-hidden="true" />
            </div>
            <div className="auth-principle">
              <span className="auth-principle__icon"><Workflow size={17} aria-hidden="true" /></span>
              <span><strong>Traceable lifecycle</strong><small>Follow work from open to resolved.</small></span>
              <ArrowRight size={15} aria-hidden="true" />
            </div>
          </div>
        </div>

        <div className="auth-brand__footer">
          <span>CloudOps Tracker</span>
          <span>Reliable operations start with a clear signal.</span>
        </div>
        <span className="auth-brand__decoration" aria-hidden="true" />
      </aside>

      <main className="auth-main">
        <header className="auth-main__topbar">
          <Link className="auth-brand auth-brand--mobile" to="/" aria-label="CloudOps Tracker home">
            <span className="auth-brand__mark"><Cloud size={18} aria-hidden="true" /></span>
            <span>CloudOps <span className="auth-brand__light">Tracker</span></span>
          </Link>
          <ThemeToggle />
        </header>
        <div className="auth-main__content">
          <Outlet />
        </div>
        <footer className="auth-main__footer">Secure access to your operations workspace</footer>
      </main>
    </div>
  )
}
