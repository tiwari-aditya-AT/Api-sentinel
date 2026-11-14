import { useCallback, useEffect, useMemo, useState } from "react";
import Auth from "./pages/Auth";
import Analytics from "./pages/Analytics";
import Dashboard from "./pages/Dashboard";
import Endpoints from "./pages/Endpoints";
import Incidents from "./pages/Incidents";
import MonitorDetail from "./pages/MonitorDetail";
import Sidebar from "./components/Sidebar";
import Icon from "./components/Icon";
import api, { TOKEN_KEY, UNAUTHORIZED_EVENT } from "./api/api";
import { readTokenEmail } from "./utils/auth";
import "./App.css";

const THEME_KEY = "sentinel-theme";

const PAGE_CRUMBS = {
  dashboard: "Dashboard",
  endpoints: "Endpoints",
  incidents: "Incidents",
  analytics: "Analytics",
};

const PAGE_SECTIONS = {
  dashboard: "MAIN",
  endpoints: "MAIN",
  incidents: "MAIN",
  analytics: "APM",
  endpoint: "ENDPOINTS",
};

export default function App() {
  const [authenticated, setAuthenticated] = useState(() =>
    Boolean(localStorage.getItem(TOKEN_KEY)),
  );
  const [page, setPage] = useState("dashboard");
  const [endpointId, setEndpointId] = useState(null);
  const [monitors, setMonitors] = useState([]);
  const [monitorsLoading, setMonitorsLoading] = useState(true);
  const [monitorsError, setMonitorsError] = useState("");
  const [query, setQuery] = useState("");
  const [clock, setClock] = useState(() => new Date());
  const [theme, setTheme] = useState(() => {
    const stored = localStorage.getItem(THEME_KEY);
    return stored === "dark" || stored === "light" ? stored : "light";
  });
  const email = useMemo(
    () => (authenticated ? readTokenEmail() : ""),
    [authenticated],
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", theme === "dark" ? "#0a0a0a" : "#ffffff");
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  }, []);

  const loadMonitors = useCallback(async () => {
    setMonitorsLoading(true);
    try {
      const response = await api.get("/monitors");
      setMonitors(response.data);
      setMonitorsError("");
    } catch (requestError) {
      setMonitorsError(
        requestError?.response
          ? "Could not load your endpoints."
          : "Cannot reach the API. Check that the backend is running.",
      );
    } finally {
      setMonitorsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authenticated) return;

    loadMonitors();
    const timer = window.setInterval(loadMonitors, 20000);
    return () => window.clearInterval(timer);
  }, [authenticated, loadMonitors]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    function handleUnauthorized() {
      setAuthenticated(false);
      setPage("dashboard");
      setEndpointId(null);
      setMonitors([]);
      setQuery("");
    }

    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () =>
      window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  const openEndpoint = useCallback((id) => {
    setEndpointId(id);
    setPage("endpoint");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const navigate = useCallback((nextPage) => {
    setPage(nextPage);
    setEndpointId(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  function signOut() {
    localStorage.removeItem(TOKEN_KEY);
    setAuthenticated(false);
    setPage("dashboard");
    setEndpointId(null);
    setMonitors([]);
    setQuery("");
  }

  function handleAuthenticated() {
    setAuthenticated(true);
    setPage("dashboard");
    loadMonitors();
  }

  const selectedMonitor = monitors.find(
    (monitor) => String(monitor.id) === String(endpointId),
  );

  const currentCrumb =
    page === "endpoint"
      ? (selectedMonitor?.name ?? "Endpoint")
      : (PAGE_CRUMBS[page] ?? "Dashboard");

  if (!authenticated) {
    return (
      <Auth
        onAuthenticated={handleAuthenticated}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  let content;

  if (page === "endpoint" && endpointId != null) {
    content = (
      <MonitorDetail
        monitorId={endpointId}
        onBack={() => navigate("endpoints")}
        onChanged={loadMonitors}
      />
    );
  } else if (page === "endpoints") {
    content = (
      <Endpoints
        monitors={monitors}
        loading={monitorsLoading}
        reload={loadMonitors}
        query={query}
        onOpenEndpoint={openEndpoint}
        loadError={monitorsError}
      />
    );
  } else if (page === "incidents") {
    content = <Incidents onOpenEndpoint={openEndpoint} />;
  } else if (page === "analytics") {
    content = (
      <Analytics
        monitors={monitors}
        onNavigate={navigate}
        onOpenEndpoint={openEndpoint}
      />
    );
  } else {
    content = (
      <Dashboard onNavigate={navigate} onOpenEndpoint={openEndpoint} />
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        page={page}
        activeEndpointId={endpointId}
        monitors={monitors}
        onNavigate={navigate}
        onOpenEndpoint={openEndpoint}
        query={query}
        onQueryChange={setQuery}
        onSignOut={signOut}
        email={email}
      />

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <span className="crumb-section">
              {PAGE_SECTIONS[page] ?? "MAIN"}
            </span>
            <span className="crumb-sep">/</span>
            <span className="crumb-current">{currentCrumb}</span>
          </div>

          <div className="topbar-right">
            <span className="live-chip">
              <span className="pulse-dot" aria-hidden="true" />
              Live
            </span>
            <span className="topbar-clock">
              {clock.toLocaleTimeString(undefined, {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </span>
            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              title={`Switch to ${theme === "dark" ? "day" : "night"} view`}
              aria-label={`Switch to ${theme === "dark" ? "day" : "night"} view`}
            >
              <Icon name={theme === "dark" ? "sun" : "moon"} size={14} />
              <span>{theme === "dark" ? "Day" : "Night"}</span>
            </button>
          </div>
        </header>

        <main className="workspace-body">{content}</main>
      </div>
    </div>
  );
}
