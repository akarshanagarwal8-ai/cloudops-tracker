import { classNames } from '@/lib/classNames.js'

const tones = {
  neutral: 'badge--neutral',
  info: 'badge--info',
  success: 'badge--success',
  warning: 'badge--warning',
  danger: 'badge--danger',
  open: 'badge--open',
  progress: 'badge--progress',
  resolved: 'badge--resolved',
  low: 'badge--low',
  medium: 'badge--medium',
  high: 'badge--high',
  critical: 'badge--critical',
}

export function Badge({ tone = 'neutral', dot = false, className, children, ...props }) {
  return (
    <span {...props} className={classNames('badge', tones[tone] ?? tones.neutral, className)}>
      {dot && <span className="badge__dot" aria-hidden="true" />}
      {children}
    </span>
  )
}
