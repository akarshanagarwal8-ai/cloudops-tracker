import { classNames } from '@/lib/classNames.js'

export function Card({ as: Element = 'section', className, children, ...props }) {
  return (
    <Element {...props} className={classNames('card', className)}>
      {children}
    </Element>
  )
}

export function CardHeader({ eyebrow, title, description, action, className }) {
  return (
    <div className={classNames('card__header', className)}>
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        {title && <h2 className="card__title">{title}</h2>}
        {description && <p className="card__description">{description}</p>}
      </div>
      {action}
    </div>
  )
}
