import Icon from "./Icon";

export default function MetricCard({
  label,
  value,
  unit,
  hint,
  icon,
  tone = "blue",
  bar,
}) {
  const width = Math.min(100, Math.max(0, Number(bar) || 0));

  return (
    <article className={`metric-card tone-${tone}`}>
      <div className="metric-copy">
        <p className="metric-label">{label}</p>
        <p className="metric-value">
          {value}
          {unit && <span className="metric-unit">{unit}</span>}
        </p>
        {hint && <p className="metric-hint">{hint}</p>}
      </div>

      <span className="metric-icon" aria-hidden="true">
        <Icon name={icon} size={18} />
      </span>

      {typeof bar === "number" && (
        <span className="metric-bar" aria-hidden="true">
          <span style={{ width: `${width}%` }} />
        </span>
      )}
    </article>
  );
}
