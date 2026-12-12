import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { Sidebar } from '@/components/layout/Sidebar.jsx'

export function MobileNavDrawer({ open, onClose, returnFocusRef }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const returnFocusElement = returnFocusRef?.current
    const focusable = () => [...(dialogRef.current?.querySelectorAll('a[href], button:not(:disabled)') ?? [])]
    focusable()[0]?.focus()

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      } else if (event.key === 'Tab') {
        const items = focusable()
        if (!items.length) return
        const first = items[0]
        const last = items[items.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      returnFocusElement?.focus()
    }
  }, [open, onClose, returnFocusRef])

  if (!open) return null

  return (
    <div
      className="mobile-nav__backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      onTouchStart={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        ref={dialogRef}
        className="mobile-nav__dialog"
        id="primary-navigation-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Primary navigation"
      >
        <div className="mobile-nav__top">
          <span>Navigation</span>
          <button type="button" className="mobile-nav__close" onClick={onClose} aria-label="Close navigation">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <Sidebar mobile onNavigate={onClose} />
      </section>
    </div>
  )
}
