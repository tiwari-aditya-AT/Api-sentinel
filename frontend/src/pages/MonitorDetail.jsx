import { useCallback, useEffect, useMemo, useState } from "react";
import api, { getApiErrorMessage } from "../api/api";
import Icon from "../components/Icon";
import MetricCard from "../components/MetricCard";
import MonitorChart from "../components/MonitorChart";
import StatusPill from "../components/StatusPill";
import UptimeHeatmap from "../components/UptimeHeatmap";
import {
  formatCompactDateTime,
  formatDateTime,
  formatDuration,
  formatInterval,
} from "../utils/format";
import {
  computeStats,
  filterByRange,
  formatNumber,
} from "../utils/stats";

const HISTORY_LIMIT = 200;

const RANGES = [
  { id: "1h", label: "1h" },
  { id: "24h", label: "24h" },
  { id: "7d", label: "7d" },
  { id: "all", label: "All" },
];

export default function MonitorDetail({ monitorId, onBack, onChanged }) {
  const [monitor, setMonitor] = useState(null);
  const [history, setHistory] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [range, setRange] = useState("24h");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);

      try {
        const [monitorResponse, historyResponse, incidentResponse] =
          await Promise.all([
            api.get(`/monitors/${monitorId}`),
            api.get(`/monitors/${monitorId}/health-checks`, {
              params: { limit: HISTORY_LIMIT },
            }),
            api.get("/incidents"),
          ]);

        setMonitor(monitorResponse.data);
        setHistory(historyResponse.data);
        setIncidents(
          incidentResponse.data.filter(
            (incident) => String(incident.monitorId) === String(monitorId),
          ),
        );
        setError("");
      } catch (requestError) {
        setError(
          getApiErrorMessage(requestError, "Could not load this endpoint."),
        );
      } finally {
        setLoading(false);
      }
    },
    [monitorId],
  );

  useEffect(() => {
    load();
    const timer = window.setInterval(() => load({ silent: true }), 20000);
    return () => window.clearInterval(timer);
  }, [load]);

  const windowedHistory = useMemo(
    () => filterByRange(history, range),
    [history, range],
  );
  const stats = useMemo(() => computeStats(windowedHistory), [windowedHistory]);
  const latest = history[0];

  const openIncidents = incidents.filter(
    (incident) => incident.status === "OPEN",
  ).length;

  const statusTone = !monitor
    ? "neutral"
    : !monitor.active
      ? "neutral"
      : latest?.status === "UP"
        ? latest.alerted
          ? "warning"
          : "up"
        : latest?.status === "DOWN"
          ? "down"
          : "warning";

  const statusLabel = !monitor
    ? "LOADING"
    : !monitor.active
      ? "PAUSED"
      : (latest?.status ?? "UNKNOWN");

  async function toggleActive() {
    if (!monitor) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await api.put(`/monitors/${monitor.id}`, {
        name: monitor.name,
        url: monitor.url,
        checkIntervalSeconds: monitor.checkIntervalSeconds,
        alertResponseTimeMs: monitor.alertResponseTimeMs,
        active: !monitor.active,
      });
      setMessage(monitor.active ? "Endpoint paused." : "Endpoint activated.");
      await load({ silent: true });
      onChanged?.();
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, "Could not update this endpoint."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteEndpoint() {
    if (!monitor) return;
    if (
      !window.confirm(
        `Delete "${monitor.name}" and all of its history? This cannot be undone.`,
      )
    ) {
      return;
    }

    setBusy(true);

    try {
      await api.delete(`/monitors/${monitor.id}`);
      onChanged?.();
      onBack();
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, "Could not delete this endpoint."),
      );
      setBusy(false);
    }
  }

  if (loading && !monitor) {
    return (
      <div className="page">
        <p className="empty-line">Loading endpoint…</p>
      </div>
    );
  }

  if (!monitor) {
    return (
      <div className="page">
        <button type="button" className="back-link" onClick={onBack}>
          <span aria-hidden="true">←</span> Back to endpoints
        </button>
        <div className="alert alert-error" role="alert">
          {error || "Endpoint not found."}
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <button type="button" className="back-link" onClick={onBack}>
        <span aria-hidden="true">←</span> Back
      </button>

      <header className="detail-head">
        <div className="detail-heading">
          <div className="page-title-row">
            <h1>{monitor.name}</h1>
            <StatusPill tone={statusTone}>{statusLabel}</StatusPill>
          </div>
          <a
            className="detail-url"
            href={monitor.url}
            target="_blank"
            rel="noreferrer"
          >
            {monitor.url}
            <Icon name="external" size={13} />
          </a>

          <div className="tag-row">
            <span className="chip chip-method">GET</span>
            <span className="chip">
              <Icon name="clock" size={12} />
              Every {formatInterval(monitor.checkIntervalSeconds)}
            </span>
            <span className={`chip ${monitor.active ? "chip-ok" : "chip-idle"}`}>
              <Icon name={monitor.active ? "check" : "pause"} size={12} />
              {monitor.active ? "Active" : "Paused"}
            </span>
            {monitor.alertResponseTimeMs != null ? (
              <span className="chip chip-warn">
                <Icon name="bolt" size={12} />
                Alert over {monitor.alertResponseTimeMs.toLocaleString()} ms
              </span>
            ) : (
              <span className="chip chip-idle">Failures only</span>
            )}
          </div>
        </div>

        <div className="detail-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => load()}
            disabled={loading}
          >
            <Icon name="refresh" size={15} />
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={toggleActive}
            disabled={busy}
          >
            <Icon name={monitor.active ? "pause" : "play"} size={15} />
            {monitor.active ? "Pause" : "Activate"}
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={deleteEndpoint}
            disabled={busy}
          >
            <Icon name="trash" size={15} />
            Delete
          </button>
        </div>
      </header>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="alert alert-success" role="status">
          {message}
        </div>
      )}

      <section className="metric-grid" aria-label="Endpoint metrics">
        <MetricCard
          label="Checks"
          value={stats.total}
          hint={`last ${
            range === "all" ? "200 checks" : RANGES.find((r) => r.id === range)?.label
          }`}
          icon="pulse"
          tone="blue"
          bar={Math.min(100, (stats.total / 60) * 100)}
        />
        <MetricCard
          label="Success %"
          value={stats.successRate}
          unit="%"
          hint={`${stats.up} of ${stats.total} passed`}
          icon="check"
          tone="green"
          bar={stats.successRate}
        />
        <MetricCard
          label="Alert %"
          value={stats.alertRate}
          unit="%"
          hint={
            monitor.alertResponseTimeMs != null
              ? `budget ${monitor.alertResponseTimeMs.toLocaleString()} ms`
              : "failures counted"
          }
          icon="alert"
          tone="red"
          bar={stats.alertRate}
        />
        <MetricCard
          label="Avg time"
          value={formatNumber(stats.average)}
          unit="ms"
          hint={`P95 ${formatNumber(stats.p95)} ms · P99 ${formatNumber(
            stats.p99,
          )} ms`}
          icon="clock"
          tone="purple"
          bar={
            monitor.alertResponseTimeMs
              ? (stats.average / monitor.alertResponseTimeMs) * 100
              : 55
          }
        />
      </section>

      <section className="panel chart-panel">
        <div className="panel-head">
          <div>
            <h2>Overview chart (status code &amp; duration)</h2>
            <p>
              {openIncidents > 0
                ? `${openIncidents} open incident${openIncidents === 1 ? "" : "s"}`
                : "No open incidents"}
              {latest ? ` · last check ${formatDateTime(latest.checkedAt)}` : ""}
            </p>
          </div>
          <div className="range-tabs" role="group" aria-label="Time range">
            {RANGES.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`range-tab ${range === option.id ? "is-active" : ""}`}
                aria-pressed={range === option.id}
                onClick={() => setRange(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <MonitorChart
          history={windowedHistory}
          threshold={monitor.alertResponseTimeMs}
        />
      </section>

      <div className="panel-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Uptime &amp; latency distribution</h2>
              <p>Each cell is one scheduled check</p>
            </div>
            <span className="chip chip-idle">
              {history.length} check{history.length === 1 ? "" : "s"} kept
            </span>
          </div>
          <UptimeHeatmap history={history} />
          <div className="stat-strip">
            <div>
              <span>P95</span>
              <strong>{formatNumber(stats.p95)} ms</strong>
            </div>
            <div>
              <span>P99</span>
              <strong>{formatNumber(stats.p99)} ms</strong>
            </div>
            <div>
              <span>Average</span>
              <strong>{formatNumber(stats.average)} ms</strong>
            </div>
            <div>
              <span>Fastest</span>
              <strong>
                {history.length
                  ? `${formatNumber(
                      Math.min(...history.map((c) => c.responseTimeMs)),
                    )} ms`
                  : "—"}
              </strong>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Incidents</h2>
              <p>{incidents.length} recorded for this endpoint</p>
            </div>
          </div>

          {incidents.length === 0 ? (
            <div className="empty-state compact">
              <span className="empty-icon is-green">
                <Icon name="shield" size={20} />
              </span>
              <h3>No incidents</h3>
              <p>This endpoint has not had a recorded outage.</p>
            </div>
          ) : (
            <ul className="incident-list compact">
              {incidents.map((incident) => {
                const isOpen = incident.status === "OPEN";

                return (
                  <li key={incident.id} className="incident-static">
                    <span
                      className={`incident-dot ${isOpen ? "is-down" : "is-up"}`}
                      aria-hidden="true"
                    />
                    <span className="incident-row-copy">
                      <strong>INC-{incident.id}</strong>
                      <span>
                        {formatDateTime(incident.startedAt)} ·{" "}
                        {formatDuration(
                          incident.startedAt,
                          incident.resolvedAt,
                        )}
                      </span>
                    </span>
                    <StatusPill tone={isOpen ? "down" : "up"}>
                      {isOpen ? "OPEN" : "RESOLVED"}
                    </StatusPill>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Recent checks</h2>
            <p>Newest first · showing {Math.min(history.length, 12)} of {history.length}</p>
          </div>
        </div>

        {history.length === 0 ? (
          <p className="empty-line">
            No checks yet. The scheduler records a result after the first run.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Checked</th>
                  <th scope="col">Status</th>
                  <th scope="col">HTTP</th>
                  <th scope="col">Response</th>
                  <th scope="col">Alert</th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 12).map((check) => {
                  const isUp = check.status === "UP";

                  return (
                    <tr key={check.id}>
                      <td className="muted-cell">
                        {formatCompactDateTime(check.checkedAt)}
                      </td>
                      <td>
                        <StatusPill
                          tone={isUp ? (check.alerted ? "warning" : "up") : "down"}
                        >
                          {check.status}
                        </StatusPill>
                      </td>
                      <td className="mono-cell">
                        {check.httpStatusCode ?? "—"}
                      </td>
                      <td>
                        <span
                          className={`latency ${
                            check.alerted ? "is-alert" : ""
                          }`}
                        >
                          {formatNumber(check.responseTimeMs)} ms
                        </span>
                      </td>
                      <td>
                        {check.alerted ? (
                          <span className="chip chip-warn">
                            <Icon name="bolt" size={11} />
                            alert
                          </span>
                        ) : (
                          <span className="muted-cell">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
