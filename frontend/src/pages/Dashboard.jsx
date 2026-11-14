import { useCallback, useEffect, useState } from "react";
import api, { getApiErrorMessage } from "../api/api";
import Icon from "../components/Icon";
import MetricCard from "../components/MetricCard";
import PageHeader from "../components/PageHeader";
import StatusPill from "../components/StatusPill";
import { formatCompactDateTime, formatDateTime, formatDuration, formatInterval } from "../utils/format";
import { formatNumber } from "../utils/stats";

const EMPTY_SUMMARY = {
  totalMonitors: 0,
  activeMonitors: 0,
  healthyMonitors: 0,
  downMonitors: 0,
  openIncidents: 0,
  alertingMonitors: 0,
};

const STATUS_TONES = {
  UP: "up",
  DOWN: "down",
  PAUSED: "neutral",
  UNKNOWN: "warning",
};

export default function Dashboard({ onNavigate, onOpenEndpoint }) {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);

  const loadOverview = useCallback(async () => {
    try {
      const response = await api.get("/dashboard/overview");
      setOverview(response.data);
      setError("");
      setUpdatedAt(new Date());
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, "Could not load the dashboard."),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
    const timer = window.setInterval(loadOverview, 15000);
    return () => window.clearInterval(timer);
  }, [loadOverview]);

  const summary = overview?.summary ?? EMPTY_SUMMARY;
  const monitors = overview?.monitors ?? [];
  const incidents = overview?.recentIncidents ?? [];

  const active = Math.max(summary.activeMonitors, 1);

  const cards = [
    {
      key: "endpoints",
      label: "Endpoints",
      value: summary.totalMonitors,
      hint: `${summary.activeMonitors} active`,
      icon: "globe",
      tone: "blue",
      bar: summary.totalMonitors ? (summary.activeMonitors / summary.totalMonitors) * 100 : 0,
    },
    {
      key: "healthy",
      label: "Healthy",
      value: summary.healthyMonitors,
      hint: `of ${summary.activeMonitors} active`,
      icon: "shield",
      tone: "green",
      bar: (summary.healthyMonitors / active) * 100,
    },
    {
      key: "down",
      label: "Down",
      value: summary.downMonitors,
      hint: "failed last check",
      icon: "alert",
      tone: "red",
      bar: (summary.downMonitors / active) * 100,
    },
    {
      key: "alerts",
      label: "Alerts",
      value: summary.alertingMonitors,
      hint: "over latency budget",
      icon: "bolt",
      tone: "amber",
      bar: (summary.alertingMonitors / active) * 100,
    },
    {
      key: "incidents",
      label: "Open incidents",
      value: summary.openIncidents,
      hint: "unresolved outages",
      icon: "pulse",
      tone: "purple",
      bar: summary.totalMonitors
        ? (summary.openIncidents / summary.totalMonitors) * 100
        : 0,
    },
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow="MONITORING OVERVIEW"
        title="System at a glance"
        subtitle="Live health, latency alerts and incidents across every endpoint you monitor."
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={loadOverview}
              disabled={loading}
            >
              <Icon name="refresh" size={15} />
              {loading ? "Refreshing" : "Refresh"}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate("endpoints")}
            >
              <Icon name="plus" size={15} />
              Add endpoint
            </button>
          </>
        }
      />

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <section className="metric-grid" aria-label="Monitoring summary">
        {cards.map((card) => (
          <MetricCard
            key={card.key}
            label={card.label}
            value={card.value}
            hint={card.hint}
            icon={card.icon}
            tone={card.tone}
            bar={card.bar}
          />
        ))}
      </section>

      <div className="panel-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Endpoint health</h2>
              <p>
                {monitors.length} endpoint{monitors.length === 1 ? "" : "s"} ·
                updated {updatedAt ? formatDateTime(updatedAt) : "—"}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate("endpoints")}
            >
              Manage
            </button>
          </div>

          {loading && !overview ? (
            <p className="empty-line">Loading endpoints…</p>
          ) : monitors.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">
                <Icon name="globe" size={22} />
              </span>
              <h3>No endpoints yet</h3>
              <p>Add your first endpoint to start collecting uptime data.</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate("endpoints")}
              >
                Add endpoint
              </button>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Endpoint</th>
                    <th scope="col">Status</th>
                    <th scope="col">Last check</th>
                    <th scope="col">Latency</th>
                    <th scope="col">Interval</th>
                    <th scope="col" aria-label="Open" />
                  </tr>
                </thead>
                <tbody>
                  {monitors.map((monitor) => (
                    <tr
                      key={monitor.id}
                      onClick={() => onOpenEndpoint(monitor.id)}
                      tabIndex={0}
                      role="link"
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onOpenEndpoint(monitor.id);
                        }
                      }}
                    >
                      <td>
                        <div className="endpoint-cell">
                          <span
                            className={`mini-dot ${
                              monitor.status === "DOWN"
                                ? "is-down"
                                : monitor.active
                                  ? "is-up"
                                  : "is-idle"
                            }`}
                          />
                          <div>
                            <strong>{monitor.name}</strong>
                            <span className="endpoint-url">{monitor.url}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <StatusPill
                          tone={STATUS_TONES[monitor.status] ?? "neutral"}
                        >
                          {monitor.status}
                        </StatusPill>
                      </td>
                      <td className="muted-cell">
                        {monitor.checkedAt
                          ? formatCompactDateTime(monitor.checkedAt)
                          : "—"}
                      </td>
                      <td>
                        {monitor.responseTimeMs != null ? (
                          <span
                            className={`latency ${
                              monitor.alerted ? "is-alert" : ""
                            }`}
                          >
                            {formatNumber(monitor.responseTimeMs)} ms
                            {monitor.alerted && (
                              <Icon name="bolt" size={12} />
                            )}
                          </span>
                        ) : (
                          <span className="muted-cell">—</span>
                        )}
                      </td>
                      <td className="muted-cell">
                        {formatInterval(monitor.checkIntervalSeconds)}
                      </td>
                      <td className="row-end">
                        <Icon name="external" size={14} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Recent incidents</h2>
              <p>Newest outages and recoveries</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate("incidents")}
            >
              View all
            </button>
          </div>

          {incidents.length === 0 ? (
            <div className="empty-state compact">
              <span className="empty-icon is-green">
                <Icon name="shield" size={20} />
              </span>
              <h3>No incidents</h3>
              <p>All quiet. Outages appear here automatically.</p>
            </div>
          ) : (
            <ul className="incident-list compact">
              {incidents.map((incident) => {
                const isOpen = incident.status === "OPEN";

                return (
                  <li key={incident.id}>
                    <button
                      type="button"
                      className={`incident-row ${isOpen ? "is-open" : ""}`}
                      onClick={() => onOpenEndpoint(incident.monitorId)}
                    >
                      <span
                        className={`incident-dot ${isOpen ? "is-down" : "is-up"}`}
                        aria-hidden="true"
                      />
                      <span className="incident-row-copy">
                        <strong>{incident.monitorName}</strong>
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
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
