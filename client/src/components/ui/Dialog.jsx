import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/Button.jsx'

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'

export function Dialog({ title, description, onClose, children, closeDisabled = false, initialFocus = false, className = '' }) {
  const dialogRef = useRef(null)
  const previousFocus = useRef(null)

  useEffect(() => {
    previousFocus.current = document.activeElement
    document.body.dataset.dialogOpen = 'true'
    const dialog = dialogRef.current
    const target = (initialFocus ? dialog?.querySelector('[data-dialog-autofocus]') : null)
      ?? dialog?.querySelector('[data-dialog-autofocus]')
      ?? dialog?.querySelector('input:not([type="hidden"]), select, textarea, button:not([disabled])')
    target?.focus()

    return () => {
      delete document.body.dataset.dialogOpen
      if (previousFocus.current?.isConnected) previousFocus.current.focus()
    }
  }, [initialFocus])

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      if (!closeDisabled) onClose()
      return
    }
    if (event.key !== 'Tab') return
    const items = [...(dialogRef.current?.querySelectorAll(FOCUSABLE) ?? [])]
    if (items.length === 0) {
      event.preventDefault()
      dialogRef.current?.focus()
      return
    }
    const first = items[0]
    const last = items.at(-1)
    if (event.shiftKey && (document.activeElement === first || !dialogRef.current.contains(document.activeElement))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current.contains(document.activeElement))) {
      event.preventDefault()
      first.focus()
    }
  }

  return createPortal(
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !closeDisabled) onClose() }}>
      <section
        aria-labelledby="incident-dialog-title"
        aria-describedby={description ? 'incident-dialog-description' : undefined}
        aria-modal="true"
        className={`dialog-panel ${className}`}
        onKeyDown={handleKeyDown}
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <header className="dialog-header">
          <div>
            <h2 id="incident-dialog-title">{title}</h2>
            {description && <p id="incident-dialog-description">{description}</p>}
          </div>
          <Button variant="ghost" size="sm" className="dialog-close" aria-label="Close dialog" disabled={closeDisabled} onClick={onClose}>
            <X size={17} aria-hidden="true" />
          </Button>
        </header>
        {children}
      </section>
    </div>,
    document.body,
  )
}
