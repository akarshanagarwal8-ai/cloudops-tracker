import { LoaderCircle } from 'lucide-react'
import { classNames } from '@/lib/classNames.js'

const variants = {
  primary: 'button--primary',
  secondary: 'button--secondary',
  outline: 'button--outline',
  ghost: 'button--ghost',
  danger: 'button--danger',
}

const sizes = {
  sm: 'button--sm',
  md: 'button--md',
  lg: 'button--lg',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className,
  type = 'button',
  children,
  ...props
}) {
  return (
    <button
      {...props}
      type={type}
      className={classNames('button', variants[variant] ?? variants.primary, sizes[size] ?? sizes.md, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading && <LoaderCircle className="button__spinner" aria-hidden="true" />}
      <span>{children}</span>
    </button>
  )
}
