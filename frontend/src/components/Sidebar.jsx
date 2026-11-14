import { useMemo, useState } from "react";
import Icon from "./Icon";
import { initialsFromEmail } from "../utils/auth";

const PRIMARY_NAV = [
  {
    label: "MAIN",
    items: [
      { id: "dashboard", label: "Dashboard", num: "01" },
      { id: "endpoints", label: "Endpoints", num: "02" },
      { id: "incidents", label: "Incidents", num: "03" },
    ],
  },
  {
    label: "APM",
    items: [{ id: "analytics", label: "Analytics", num: "04" }],
  },
];

export default function Sidebar({
  page,
  activeEndpointId,
  monitors,
  onNavigate,
  onOpenEndpoint,
  query,
  onQueryChange,
  onSignOut,
  email,
}) {
  const [searchFocused, setSearchFocused] = useState(false);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];

    return monitors
      .filter(
        (monitor) =>
          monitor.name.toLowerCase().includes(needle) ||
          monitor.url.toLowerCase().includes(needle),
      )
      .slice(0, 6);
  }, [monitors, query]);

  const quickEndpoints = monitors.slice(0, 4);
  const showResults = searchFocused && query.trim().length > 0;

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="brand-mark" aria-hidden="true">
          <Icon name="pulse" size={19} />
        </span>
        <div className="brand-copy">
          <span className="brand-name">API Sentinel</span>
          <span className="brand-sub">monitor everything</span>
        </div>
      </div>

      <div className="sidebar-search">
        <label className="search-field" htmlFor="endpoint-search">
          <Icon name="search" size={15} />
          <input
            id="endpoint-search"
            type="search"
            value={query}
            placeholder="Quick search..."
            autoComplete="off"
            onFocus={() => setSearchFocused(true)}
            onBlur={() => window.setTimeout(() => setSearchFocused(false), 150)}
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </label>

        {showResults && (
          <div className="search-results">
            {matches.length === 0 ? (
              <p className="search-empty">No endpoints match</p>
            ) : (
              matches.map((monitor) => (
                <button
                  key={monitor.id}
                  type="button"
                  className="search-result"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    onQueryChange("");
                    setSearchFocused(false);
                    onOpenEndpoint(monitor.id);
                  }}
                >
                  <span
                    className={`mini-dot ${monitor.active ? "is-up" : "is-idle"}`}
                    aria-hidden="true"
                  />
                  <span className="search-result-copy">
                    <strong>{monitor.name}</strong>
                    <span>{monitor.url}</span>
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <nav className="sidebar-nav" aria-label="Main navigation">
        {PRIMARY_NAV.map((group) => (
          <div key={group.label} className="nav-group">
            <p className="nav-group-label">{group.label}</p>
            {group.items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${page === item.id ? "is-active" : ""}`}
                aria-current={page === item.id ? "page" : undefined}
                onClick={() => onNavigate(item.id)}
              >
                <span className="nav-num">{item.num}</span>
                <span>{item.label}</span>
                {item.id === "endpoints" && monitors.length > 0 && (
                  <span className="nav-badge">{monitors.length}</span>
                )}
              </button>
            ))}
          </div>
        ))}

        <div className="nav-group">
          <p className="nav-group-label">ENDPOINTS</p>
          {quickEndpoints.length === 0 ? (
            <p className="nav-placeholder">No endpoints yet</p>
          ) : (
            quickEndpoints.map((monitor) => (
              <button
                key={monitor.id}
                type="button"
                className={`nav-item nav-item-sub ${
                  page === "endpoint" && activeEndpointId === monitor.id
                    ? "is-active"
                    : ""
                }`}
                onClick={() => onOpenEndpoint(monitor.id)}
              >
                <span
                  className={`mini-dot ${monitor.active ? "is-up" : "is-idle"}`}
                  aria-hidden="true"
                />
                <span className="nav-item-name">{monitor.name}</span>
              </button>
            ))
          )}
        </div>
      </nav>

      <div className="sidebar-foot">
        <div className="watch-state">
          <span className="pulse-dot" aria-hidden="true" />
          <div>
            <strong>Watching in real time</strong>
            <span>Scheduler checks every 10s</span>
          </div>
        </div>

        <div className="user-chip">
          <span className="user-avatar" aria-hidden="true">
            {initialsFromEmail(email)}
          </span>
          <span className="user-meta">
            <strong>{email ? email.split("@")[0] : "workspace"}</strong>
            <span>{email || "signed in"}</span>
          </span>
          <button
            type="button"
            className="icon-button"
            onClick={onSignOut}
            title="Sign out"
            aria-label="Sign out"
          >
            <Icon name="logout" size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
}
