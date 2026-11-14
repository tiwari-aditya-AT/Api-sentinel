import { useMemo, useRef, useState } from "react";
import api, { getApiErrorMessage } from "../api/api";
import Icon from "../components/Icon";
import PageHeader from "../components/PageHeader";
import StatusPill from "../components/StatusPill";
import { formatCompactDateTime, formatInterval } from "../utils/format";

const EMPTY_FORM = {
  name: "",
  url: "",
  checkIntervalSeconds: "60",
  alertResponseTimeMs: "",
};

export default function Endpoints({
  monitors,
  loading,
  reload,
  query,
  onOpenEndpoint,
  loadError,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const formRef = useRef(null);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return monitors;

    return monitors.filter(
      (monitor) =>
        monitor.name.toLowerCase().includes(needle) ||
        monitor.url.toLowerCase().includes(needle),
    );
  }, [monitors, query]);

  const activeCount = monitors.filter((monitor) => monitor.active).length;
  const alertCount = monitors.filter(
    (monitor) => monitor.alertResponseTimeMs != null,
  ).length;

  function updateField(field) {
    return (event) => {
      setForm((current) => ({ ...current, [field]: event.target.value }));
    };
  }

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
  }

  function focusForm() {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => {
      formRef.current?.querySelector("input")?.focus();
    }, 220);
  }

  function startEdit(monitor) {
    setEditingId(monitor.id);
    setForm({
      name: monitor.name,
      url: monitor.url,
      checkIntervalSeconds: String(monitor.checkIntervalSeconds),
      alertResponseTimeMs:
        monitor.alertResponseTimeMs == null
          ? ""
          : String(monitor.alertResponseTimeMs),
    });
    setError("");
    setMessage("");
    focusForm();
  }

  function validateForm() {
    const name = form.name.trim();
    const interval = Number(form.checkIntervalSeconds);

    if (name.length < 2) {
      return "Enter an endpoint name with at least 2 characters.";
    }

    try {
      const parsed = new URL(form.url.trim());
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return "Only HTTP and HTTPS URLs are supported.";
      }
    } catch {
      return "Enter a valid HTTP or HTTPS URL.";
    }

    if (!Number.isInteger(interval) || interval < 30 || interval > 86400) {
      return "Check interval must be between 30 and 86,400 seconds.";
    }

    if (form.alertResponseTimeMs.trim()) {
      const threshold = Number(form.alertResponseTimeMs);
      if (!Number.isInteger(threshold) || threshold < 1 || threshold > 600000) {
        return "Alert threshold must be between 1 and 600,000 ms.";
      }
    }

    return "";
  }

  function buildPayload(currentActive) {
    return {
      name: form.name.trim(),
      url: form.url.trim(),
      checkIntervalSeconds: Number(form.checkIntervalSeconds),
      alertResponseTimeMs: form.alertResponseTimeMs.trim()
        ? Number(form.alertResponseTimeMs)
        : null,
      active: currentActive,
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);

    try {
      if (editingId) {
        const current = monitors.find((monitor) => monitor.id === editingId);
        await api.put(
          `/monitors/${editingId}`,
          buildPayload(current ? current.active : true),
        );
        setMessage("Endpoint updated.");
      } else {
        const payload = buildPayload(true);
        delete payload.active;
        await api.post("/monitors", payload);
        setMessage("Endpoint added. The first check runs shortly.");
      }

      resetForm();
      await reload();
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, "Could not save the endpoint."),
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleMonitor(monitor) {
    setError("");
    setMessage("");
    setBusyId(monitor.id);

    try {
      await api.put(`/monitors/${monitor.id}`, {
        name: monitor.name,
        url: monitor.url,
        checkIntervalSeconds: monitor.checkIntervalSeconds,
        alertResponseTimeMs: monitor.alertResponseTimeMs,
        active: !monitor.active,
      });
      setMessage(monitor.active ? "Endpoint paused." : "Endpoint activated.");
      await reload();
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, "Could not update the endpoint."),
      );
    } finally {
      setBusyId(null);
    }
  }

  async function deleteMonitor(monitor) {
    if (
      !window.confirm(
        `Delete "${monitor.name}" and all of its history? This cannot be undone.`,
      )
    ) {
      return;
    }

    setError("");
    setMessage("");
    setBusyId(monitor.id);

    try {
      await api.delete(`/monitors/${monitor.id}`);
      if (editingId === monitor.id) resetForm();
      setMessage("Endpoint deleted.");
      await reload();
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, "Could not delete the endpoint."),
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="ENDPOINT REGISTRY"
        title="Endpoints"
        subtitle="Register APIs, tune check intervals and set a latency budget that raises alerts."
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={reload}
              disabled={loading}
            >
              <Icon name="refresh" size={15} />
              {loading ? "Refreshing" : "Refresh"}
            </button>
            <button type="button" className="btn btn-primary" onClick={focusForm}>
              <Icon name="plus" size={15} />
              New endpoint
            </button>
          </>
        }
      />

      {loadError && (
        <div className="alert alert-error" role="alert">
          {loadError}
        </div>
      )}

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

      <section className="panel" ref={formRef}>
        <div className="panel-head">
          <div>
            <h2>{editingId ? "Update endpoint" : "Add an endpoint"}</h2>
          </div>
          {editingId && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={resetForm}
            >
              Cancel edit
            </button>
          )}
        </div>

        <form className="endpoint-form" onSubmit={handleSubmit}>
          <label className="field" htmlFor="endpoint-name">
            <span>Name</span>
            <input
              id="endpoint-name"
              value={form.name}
              onChange={updateField("name")}
              placeholder="Payments API"
              maxLength={100}
              required
            />
          </label>

          <label className="field field-grow" htmlFor="endpoint-url">
            <span>Endpoint URL</span>
            <input
              id="endpoint-url"
              type="url"
              value={form.url}
              onChange={updateField("url")}
              placeholder="https://api.example.com/health"
              maxLength={2048}
              required
            />
          </label>

          <label className="field field-narrow" htmlFor="endpoint-interval">
            <span>Every (seconds)</span>
            <input
              id="endpoint-interval"
              type="number"
              min={30}
              max={86400}
              step={1}
              value={form.checkIntervalSeconds}
              onChange={updateField("checkIntervalSeconds")}
              required
            />
          </label>

          <label className="field field-narrow" htmlFor="endpoint-alert">
            <span>Alert above (ms)</span>
            <input
              id="endpoint-alert"
              type="number"
              min={1}
              max={600000}
              step={1}
              value={form.alertResponseTimeMs}
              onChange={updateField("alertResponseTimeMs")}
              placeholder="optional"
            />
          </label>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving
              ? "Saving…"
              : editingId
                ? "Save changes"
                : "Add endpoint"}
          </button>
        </form>

        <p className="field-hint">
          Only public HTTP or HTTPS endpoints are accepted. Minimum interval is
          30 seconds. Leave the alert field empty to alert on failures only.
        </p>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Registered endpoints</h2>
            <p>
              {visible.length} shown · {activeCount} active · {alertCount} with
              a latency budget
            </p>
          </div>
          {query.trim() && (
            <span className="chip chip-idle">Filter: “{query.trim()}”</span>
          )}
        </div>

        {loading && monitors.length === 0 ? (
          <p className="empty-line">Loading endpoints…</p>
        ) : visible.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">
              <Icon name="globe" size={22} />
            </span>
            <h3>{monitors.length === 0 ? "No endpoints yet" : "No matches"}</h3>
            <p>
              {monitors.length === 0
                ? "Add your first endpoint above to begin monitoring."
                : "Try a different search term."}
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Endpoint</th>
                  <th scope="col">Status</th>
                  <th scope="col">Interval</th>
                  <th scope="col">Alert above</th>
                  <th scope="col">Created</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((monitor) => {
                  const isBusy = busyId === monitor.id;

                  return (
                    <tr key={monitor.id}>
                      <td>
                        <button
                          type="button"
                          className="endpoint-link"
                          onClick={() => onOpenEndpoint(monitor.id)}
                        >
                          <span
                            className={`mini-dot ${
                              monitor.active ? "is-up" : "is-idle"
                            }`}
                          />
                          <span>
                            <strong>{monitor.name}</strong>
                            <span className="endpoint-url">{monitor.url}</span>
                          </span>
                        </button>
                      </td>
                      <td>
                        <StatusPill tone={monitor.active ? "up" : "neutral"}>
                          {monitor.active ? "ACTIVE" : "PAUSED"}
                        </StatusPill>
                      </td>
                      <td className="muted-cell">
                        {formatInterval(monitor.checkIntervalSeconds)}
                      </td>
                      <td>
                        {monitor.alertResponseTimeMs != null ? (
                          <span className="chip chip-warn">
                            <Icon name="bolt" size={11} />
                            {monitor.alertResponseTimeMs.toLocaleString()} ms
                          </span>
                        ) : (
                          <span className="muted-cell">failures only</span>
                        )}
                      </td>
                      <td className="muted-cell">
                        {formatCompactDateTime(monitor.createdAt)}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => onOpenEndpoint(monitor.id)}
                            title="Open details"
                            aria-label={`Open ${monitor.name}`}
                          >
                            <Icon name="external" size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => startEdit(monitor)}
                            disabled={isBusy}
                            title="Edit"
                            aria-label={`Edit ${monitor.name}`}
                          >
                            <Icon name="pencil" size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => toggleMonitor(monitor)}
                            disabled={isBusy}
                            title={monitor.active ? "Pause" : "Activate"}
                            aria-label={
                              monitor.active
                                ? `Pause ${monitor.name}`
                                : `Activate ${monitor.name}`
                            }
                          >
                            <Icon
                              name={monitor.active ? "pause" : "play"}
                              size={15}
                            />
                          </button>
                          <button
                            type="button"
                            className="icon-button is-danger"
                            onClick={() => deleteMonitor(monitor)}
                            disabled={isBusy}
                            title="Delete"
                            aria-label={`Delete ${monitor.name}`}
                          >
                            <Icon name="trash" size={15} />
                          </button>
                        </div>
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
