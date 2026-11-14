import { useCallback, useEffect, useMemo, useState } from "react";
import api, { getApiErrorMessage } from "../api/api";
import Icon from "../components/Icon";
import MetricCard from "../components/MetricCard";
import MonitorChart from "../components/MonitorChart";
import PageHeader from "../components/PageHeader";
import StatusPill from "../components/StatusPill";
import UptimeHeatmap from "../components/UptimeHeatmap";
import { formatInterval } from "../utils/format";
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

export default function Analytics({ monitors, onNavigate, onOpenEndpoint }) {
  const [selectedId, setSelectedId] = useState("");
  const [history, setHistory] = useState([]);
  const [range, setRange] = useState("24h");
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setSelectedId((current) => {
      const stillExists = monitors.some(
        (monitor) => String(monitor.id) === String(current),
      );
      return stillExists ? current : (monitors[0]?.id ?? "");
    });
  }, [monitors]);

  useEffect(() => {
    if (!selectedId) {
      setHistory([]);
      return undefined;
    }

    let cancelled = false;

    async function loadHistory() {
      setLoadingHistory(true);
      try {
        const response = await api.get(
          `/monitors/${selectedId}/health-checks`,
          { params: { limit: HISTORY_LIMIT } },
        );
        if (!cancelled) {
          setHistory(response.data);
          setError("");
        }
      } catch (requestError) {
        if (!cancelled) {
          setError(
            getApiErrorMessage(
              requestError,
              "Could not load response-time history.",
            ),
          );
        }
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    }

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [selectedId, refreshKey]);

  const selectedMonitor = monitors.find(
    (monitor) => String(monitor.id) === String(selectedId),
  );

  const windowedHistory = useMemo(
    () => filterByRange(history, range),
    [history, range],
  );
  const stats = useMemo(() => computeStats(windowedHistory), [windowedHistory]);
  const latest = history[0];

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);

  if (monitors.length === 0) {
    return (
      <div className="page">
        <PageHeader
          eyebrow="PERFORMANCE"
          title="Analytics"
          subtitle="Response-time trends, latency percentiles and uptime distribution."
        />
        <section className="panel">
          <div className="empty-state">
            <span className="empty-icon">
              <Icon name="bars" size={22} />
            </span>
            <h3>No endpoints to chart yet</h3>
            <p>
              Add an endpoint first, then response-time history will appear
              after the first scheduled check.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate("endpoints")}
            >
              Add endpoint
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="PERFORMANCE"
        title="Analytics"
        subtitle="Response-time trends, latency percentiles and uptime distribution."
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={refresh}
              disabled={loadingHistory}
            >
              <Icon name="refresh" size={15} />
              {loadingHistory ? "Refreshing" : "Refresh"}
            </button>
            {selectedMonitor && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onOpenEndpoint(selectedMonitor.id)}
              >
                <Icon name="external" size={15} />
                Open endpoint
              </button>
            )}
          </>
        }
      />

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <section className="panel">
        <div className="panel-head">
          <div className="analytics-selector">
            <label className="field field-inline" htmlFor="analytics-monitor">
              <span>Endpoint</span>
              <select
                id="analytics-monitor"
                value={selectedId}
                onChange={(event) => setSelectedId(event.target.value)}
              >
                {monitors.map((monitor) => (
                  <option key={monitor.id} value={monitor.id}>
                    {monitor.name}
                  </option>
                ))}
              </select>
            </label>

            {selectedMonitor && (
              <div className="analytics-meta">
                <StatusPill
                  tone={
                    !selectedMonitor.active
                      ? "neutral"
                      : latest?.status === "UP"
                        ? latest.alerted
                          ? "warning"
                          : "up"
                        : latest?.status === "DOWN"
                          ? "down"
                          : "warning"
                  }
                >
                  {!selectedMonitor.active
                    ? "PAUSED"
                    : (latest?.status ?? "UNKNOWN")}
                </StatusPill>
                <span className="endpoint-url">{selectedMonitor.url}</span>
                <span className="chip">
                  <Icon name="clock" size={12} />
                  {formatInterval(selectedMonitor.checkIntervalSeconds)}
                </span>
              </div>
            )}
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

        <div className="metric-grid metric-grid-inline">
          <MetricCard
            label="Checks"
            value={stats.total}
            hint="in selected window"
            icon="pulse"
            tone="blue"
            bar={Math.min(100, (stats.total / 60) * 100)}
          />
          <MetricCard
            label="Success %"
            value={stats.successRate}
            unit="%"
            hint={`${stats.up} passed`}
            icon="check"
            tone="green"
            bar={stats.successRate}
          />
          <MetricCard
            label="Alert %"
            value={stats.alertRate}
            unit="%"
            hint="failed or slow"
            icon="alert"
            tone="red"
            bar={stats.alertRate}
          />
          <MetricCard
            label="Avg time"
            value={formatNumber(stats.average)}
            unit="ms"
            hint={`P95 ${formatNumber(stats.p95)} · P99 ${formatNumber(stats.p99)}`}
            icon="clock"
            tone="purple"
            bar={
              selectedMonitor?.alertResponseTimeMs
                ? (stats.average / selectedMonitor.alertResponseTimeMs) * 100
                : 55
            }
          />
        </div>

        <div className="panel-subhead">
          <span className="eyebrow">STATUS &amp; DURATION</span>
          <span className="subhead-meta">
            {windowedHistory.length} of {history.length} checks in view
          </span>
        </div>

        <MonitorChart
          history={windowedHistory}
          threshold={selectedMonitor?.alertResponseTimeMs}
        />
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Uptime distribution</h2>
            <p>Newest checks on the right</p>
          </div>
        </div>
        <UptimeHeatmap history={history} />
      </section>
    </div>
  );
}
