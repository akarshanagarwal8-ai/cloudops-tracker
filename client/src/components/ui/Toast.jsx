import { useEffect } from 'react'
import { CheckCircle2, X } from 'lucide-react'
import { Button } from '@/components/ui/Button.jsx'

export function Toast({ message, onDismiss, duration = 5000 }) {
  useEffect(() => {
    if (!message) return undefined
    const timeout = window.setTimeout(onDismiss, duration)
    return () => window.clearTimeout(timeout)
  }, [duration, message, onDismiss])

  if (!message) return null
  return (
    <div className="app-toast" role="status" aria-live="polite">
      <CheckCircle2 size={17} aria-hidden="true" />
      <span>{message}</span>
      <Button variant="ghost" size="sm" aria-label="Dismiss notification" onClick={onDismiss}><X size={15} aria-hidden="true" /></Button>
    </div>
  )
}
