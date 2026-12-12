import { useEffect, useRef, useState } from 'react'
import { classNames } from '@/lib/classNames.js'

export function DropdownMenu({ label, trigger, children, className }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    menuRef.current?.querySelector('[role="menuitem"]')?.focus()

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  const focusItem = (index) => {
    const items = menuRef.current?.querySelectorAll('[role="menuitem"]')
    if (!items?.length) return
    items[(index + items.length) % items.length]?.focus()
  }

  const handleMenuKeyDown = (event) => {
    const items = [...(menuRef.current?.querySelectorAll('[role="menuitem"]') ?? [])]
    const current = items.indexOf(document.activeElement)
    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      focusItem(current + 1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      focusItem(current <= 0 ? items.length - 1 : current - 1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      focusItem(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      focusItem(items.length - 1)
    } else if (event.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <div className={classNames('dropdown-menu', className)} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="dropdown-menu__trigger"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setOpen(true)
          }
        }}
      >
        {trigger}
      </button>
      {open && (
        <div className="dropdown-menu__panel" role="menu" ref={menuRef} onKeyDown={handleMenuKeyDown}>
          {children}
        </div>
      )}
    </div>
  )
}

export function DropdownMenuItem({ children, icon, onClick, className, ...props }) {
  return (
    <button
      {...props}
      type="button"
      role="menuitem"
      className={classNames('dropdown-menu__item', className)}
      onClick={onClick}
    >
      {icon}
      <span>{children}</span>
    </button>
  )
}
