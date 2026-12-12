import { AlertCircle, Inbox, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button.jsx'
import { classNames } from '@/lib/classNames.js'

export function Spinner({ label = 'Loading', className }) {
  return (
    <span className={classNames('spinner', className)} role="status" aria-label={label}>
      <LoaderCircle aria-hidden="true" />
    </span>
  )
}

export function Skeleton({ className, width, height = 14 }) {
  return (
    <span
      className={classNames('skeleton', className)}
      aria-hidden="true"
      style={{ width, height }}
    />
  )
}

export function EmptyState({
  title = 'Nothing to show yet',
  description,
  action,
  icon: Icon = Inbox,
  className,
}) {
  return (
    <div className={classNames('state-panel', className)}>
      <span className="state-panel__icon"><Icon aria-hidden="true" /></span>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  )
}

export function ErrorState({
  title = 'Something went wrong',
  description = 'Please try again in a moment.',
  onRetry,
  className,
}) {
  return (
    <div className={classNames('state-panel', 'state-panel--error', className)} role="alert">
      <span className="state-panel__icon"><AlertCircle aria-hidden="true" /></span>
      <h3>{title}</h3>
      <p>{description}</p>
      {onRetry && <Button variant="outline" onClick={onRetry}>Try again</Button>}
    </div>
  )
}
