export default function PageHeader({
  eyebrow,
  title,
  subtitle,
  badge,
  actions,
  back,
}) {
  return (
    <header className="page-header">
      <div className="page-header-copy">
        {back && (
          <button type="button" className="back-link" onClick={back.onClick}>
            <span aria-hidden="true">←</span> {back.label}
          </button>
        )}
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <div className="page-title-row">
          <h1>{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}
