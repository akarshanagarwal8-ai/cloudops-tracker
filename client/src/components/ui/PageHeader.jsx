export function PageHeader({ title, description, actions }) {
  return (
    <header className="route-page-header">
      <div className="route-page-header__copy">
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="route-page-header__actions">{actions}</div>}
    </header>
  )
}
