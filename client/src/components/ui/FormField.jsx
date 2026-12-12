import { classNames } from '@/lib/classNames.js'

function FieldFrame({ id, label, hint, error, required, children, className, trailingAction }) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={classNames('field', trailingAction && 'field--has-action', className)}>
      <label className="field__label" htmlFor={id}>
        {label}
        {required && <span className="field__required" aria-hidden="true"> *</span>}
      </label>
      {children({
        'aria-describedby': describedBy,
        'aria-invalid': Boolean(error) || undefined,
        className: classNames('form-control', error && 'form-control--invalid', trailingAction && 'form-control--with-action'),
        id,
      })}
      {trailingAction}
      {hint && <p className="field__hint" id={hintId}>{hint}</p>}
      {error && <p className="field__error" id={errorId} role="alert">{error}</p>}
    </div>
  )
}

export function Input({ label, id, hint, error, required, className, trailingAction, ...props }) {
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error} required={required} className={className} trailingAction={trailingAction}>
      {(fieldProps) => <input {...props} {...fieldProps} required={required} />}
    </FieldFrame>
  )
}

export function Select({ label, id, hint, error, required, className, children, ...props }) {
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error} required={required} className={className}>
      {(fieldProps) => (
        <select {...props} {...fieldProps} required={required}>
          {children}
        </select>
      )}
    </FieldFrame>
  )
}

export function Textarea({ label, id, hint, error, required, className, ...props }) {
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error} required={required} className={className}>
      {(fieldProps) => <textarea {...props} {...fieldProps} required={required} />}
    </FieldFrame>
  )
}
