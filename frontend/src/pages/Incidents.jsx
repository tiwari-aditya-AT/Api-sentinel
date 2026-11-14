import { useCallback, useEffect, useMemo, useState } from "react";
import api, { getApiErrorMessage } from "../api/api";
import Icon from "../components/Icon";
import MetricCard from "../components/MetricCard";
import PageHeader from "../components/PageHeader";
import StatusPill from "../components/StatusPill";
import {
  formatDateTime,
  formatDuration,
} from "../utils/format";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "open", label: "Open" },
  { id: "resolved", label: "Resolved" },
];

export default function Incidents({ onOpenEndpoint }) {
  const [incidents, setIncidents] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get("/incidents");
      setIncidents(response.data);
      setError("");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Could not load incidents."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  const openCount = incidents.filter(
    (incident) => incident.status === "OPEN",
  ).length;
  const resolved = incidents.filter(
    (incident) => incident.status === "RESOLVED",
  );

  const mttr = useMemo(() => {
    if (resolved.length === 0) return 0;

    const total = resolved.reduce((sum, incident) => {
      const started = new Date(incident.startedAt).getTime();
      const ended = new Date(incident.resolvedAt).getTime();
      return sum + Math.max(0, ended - started);
    }, 0);

    return Math.round(total / resolved.length / 1000);
  }, [resolved]);

  const visible = incidents.filter((incident) => {
    if (filter === "open") return incident.status === "OPEN";
    if (filter === "resolved") return incident.status === "RESOLVED";
    return true;
  });

  return (
    <div className="page">
      <PageHeader
        eyebrow="RELIABILITY"
        title="Incident history"
        subtitle="Every outage opens an incident; the next healthy check resolves it automatically."
        actions={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadIncidents}
            disabled={loading}
          >
            <Icon name="refresh" size={15} />
            {loading ? "Refreshing" : "Refresh"}
          </button>
        }
      />

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <section className="metric-grid" aria-label="Incident summary">
        <MetricCard
          label="Total incidents"
          value={incidents.length}
          hint="all time"
          icon="pulse"
          tone="blue"
          bar={incidents.length ? 100 : 0}
        />
        <MetricCard
          label="Open"
          value={openCount}
          hint="awaiting recovery"
          icon="alert"
          tone="red"
          bar={incidents.length ? (openCount / incidents.length) * 100 : 0}
        />
        <MetricCard
          label="Resolved"
          value={resolved.length}
          hint="auto-closed on recovery"
          icon="check"
          tone="green"
          bar={incidents.length ? (resolved.length / incidents.length) * 100 : 0}
        />
        <MetricCard
          label="Mean time to resolve"
          value={mttr ? formatDuration(new Date(0), new Date(mttr * 1000)) : "—"}
          hint="resolved incidents only"
          icon="clock"
          tone="purple"
          bar={resolved.length ? 100 : 0}
        />
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>
              {incidents.length}{" "}
              {incidents.length === 1 ? "incident" : "incidents"}
            </h2>
            <p>
              {openCount} open · {resolved.length} resolved
            </p>
          </div>

          <div className="filter-group" role="group" aria-label="Filter incidents">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`filter-chip ${filter === item.id ? "is-active" : ""}`}
                aria-pressed={filter === item.id}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
                {item.id === "open" && openCount > 0 ? ` (${openCount})` : ""}
                {item.id === "resolved" && resolved.length > 0
                  ? ` (${resolved.length})`
                  : ""}
              </button>
            ))}
          </div>
        </div>

        {loading && incidents.length === 0 ? (
          <p className="empty-line">Loading incidents…</p>
        ) : visible.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon is-green">
              <Icon name="shield" size={22} />
            </span>
            <h3>
              {incidents.length === 0
                ? "No incidents recorded"
                : `No ${filter} incidents`}
            </h3>
            <p>
              {incidents.length === 0
                ? "That is a good sign. Incidents appear when a scheduled check fails."
                : "Try another filter to see the rest of the history."}
            </p>
          </div>
        ) : (
          <ul className="incident-cards">
            {visible.map((incident) => {
              const isOpen = incident.status === "OPEN";

              return (
                <li
                  key={incident.id}
                  className={`incident-card ${isOpen ? "is-open" : ""}`}
                >
                  <div className="incident-card-head">
                    <span className="incident-id">INC-{incident.id}</span>
                    <StatusPill tone={isOpen ? "down" : "up"}>
                      {isOpen ? "OPEN" : "RESOLVED"}
                    </StatusPill>
                  </div>

                  <button
                    type="button"
                    className="incident-name"
                    onClick={() => onOpenEndpoint(incident.monitorId)}
                  >
                    {incident.monitorName}
                    <Icon name="external" size={13} />
                  </button>

                  <dl className="incident-meta">
                    <div>
                      <dt>Started</dt>
                      <dd>{formatDateTime(incident.startedAt)}</dd>
                    </div>
                    <div>
                      <dt>{isOpen ? "Duration so far" : "Duration"}</dt>
                      <dd>
                        {formatDuration(
                          incident.startedAt,
                          incident.resolvedAt,
                        )}
                      </dd>
                    </div>
                  </dl>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
