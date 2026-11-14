import { formatDateTime } from "../utils/format";

const LEGEND = [
  { key: "up", label: "OK" },
  { key: "alert", label: "Slow" },
  { key: "down", label: "Fail" },
];

export default function UptimeHeatmap({ history, limit = 60 }) {
  const cells = history.slice(0, limit).reverse();

  if (cells.length === 0) {
    return (
      <div className="heatmap-block">
        <div className="heatmap-head">
          <p className="eyebrow">UPTIME HEATMAP</p>
          <span className="heatmap-empty">No checks yet</span>
        </div>
        <div className="heatmap heatmap-empty-strip" aria-hidden="true" />
      </div>
    );
  }

  const upCount = cells.filter((check) => check.status === "UP").length;
  const uptime = Math.round((upCount / cells.length) * 100);

  return (
    <div className="heatmap-block">
      <div className="heatmap-head">
        <div>
          <p className="eyebrow">UPTIME HEATMAP</p>
          <p className="heatmap-summary">
            <strong>{uptime}%</strong>
            <span>
              uptime · last {cells.length} check{cells.length === 1 ? "" : "s"}
            </span>
          </p>
        </div>
        <div className="heatmap-legend">
          {LEGEND.map((item) => (
            <span key={item.key}>
              <i className={`heat-swatch is-${item.key}`} />
              {item.label}
            </span>
          ))}
        </div>
      </div>

      <div
        className="heatmap"
        role="img"
        aria-label={`Uptime heatmap, ${uptime} percent of the last ${cells.length} checks were up`}
      >
        {cells.map((check) => {
          const tone =
            check.status !== "UP"
              ? "down"
              : check.alerted
                ? "alert"
                : "up";

          return (
            <span
              key={check.id}
              className={`heat-cell is-${tone}`}
              title={`${formatDateTime(check.checkedAt)} · ${
                check.status
              } · ${check.responseTimeMs.toLocaleString()} ms${
                check.httpStatusCode ? ` · HTTP ${check.httpStatusCode}` : ""
              }`}
            />
          );
        })}
      </div>

      <div className="heatmap-foot">
        <span>Oldest {formatDateTime(cells[0]?.checkedAt)}</span>
        <span>Latest {formatDateTime(cells[cells.length - 1]?.checkedAt)}</span>
      </div>
    </div>
  );
}
