import { useState } from "react";
import api, { TOKEN_KEY, getApiErrorMessage } from "../api/api";
import Icon from "../components/Icon";

const EMPTY_FORM = { name: "", email: "", password: "" };

const FEATURES = [
  { icon: "pulse", title: "Scheduled checks", copy: "HTTP and HTTPS probes on your interval." },
  { icon: "bolt", title: "Latency alerts", copy: "Per-endpoint budgets flag slow responses." },
  { icon: "shield", title: "Incident engine", copy: "Outages open and resolve automatically." },
];

export default function Auth({ onAuthenticated, theme = "light", onToggleTheme }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const isRegistering = mode === "register";

  function updateField(field) {
    return (event) => {
      setForm((current) => ({ ...current, [field]: event.target.value }));
    };
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
    setMessage("");
    setForm((current) => ({
      ...current,
      name: "",
      password: "",
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    const name = form.name.trim();
    const email = form.email.trim();

    if (isRegistering && name.length < 2) {
      setError("Enter a name with at least 2 characters.");
      return;
    }

    setBusy(true);

    try {
      if (isRegistering) {
        await api.post("/auth/register", {
          name,
          email,
          password: form.password,
        });

        setMessage("Account created. Sign in with your new credentials.");
        setMode("login");
        setForm((current) => ({ ...current, name: "", password: "" }));
        return;
      }

      const response = await api.post("/auth/login", {
        email,
        password: form.password,
      });

      localStorage.setItem(TOKEN_KEY, response.data.token);
      onAuthenticated();
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          isRegistering
            ? "Could not create your account."
            : "Could not sign in.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-brand">
        <div className="auth-brand-top">
          <span className="brand-mark" aria-hidden="true">
            <Icon name="pulse" size={20} />
          </span>
          <div className="brand-copy">
            <span className="brand-name">API Sentinel</span>
            <span className="brand-sub">monitor everything</span>
          </div>
        </div>

        <div className="auth-headline">
          <p className="eyebrow">WATCHLOG FOR YOUR APIS</p>
          <h1>Know the moment an endpoint stops breathing.</h1>
          <p className="page-subtitle">
            Continuous uptime checks, response-time analytics, latency alerts
            and automatic incident tracking in one command center.
          </p>
        </div>

        <ul className="auth-features">
          {FEATURES.map((feature) => (
            <li key={feature.title}>
              <span className="feature-icon">
                <Icon name={feature.icon} size={16} />
              </span>
              <span>
                <strong>{feature.title}</strong>
                <span>{feature.copy}</span>
              </span>
            </li>
          ))}
        </ul>

        <p className="auth-foot">
          <span className="pulse-dot" aria-hidden="true" />
          Scheduler online · 10s sweep · P95 &amp; P99 tracking
        </p>
      </section>

      <section className="auth-panel">
        {onToggleTheme && (
          <button
            type="button"
            className="theme-toggle auth-theme"
            onClick={onToggleTheme}
            title={`Switch to ${theme === "dark" ? "day" : "night"} view`}
            aria-label={`Switch to ${theme === "dark" ? "day" : "night"} view`}
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} size={14} />
            <span>{theme === "dark" ? "Day" : "Night"}</span>
          </button>
        )}

        <div className="auth-card">
          <p className="eyebrow">
            {isRegistering ? "NEW ACCOUNT" : "WELCOME BACK"}
          </p>
          <h2 id="auth-heading">
            {isRegistering ? "Create your account" : "Sign in"}
          </h2>
          <p className="page-subtitle">
            {isRegistering
              ? "Registration creates a standard user account."
              : "Use your account to manage your endpoints."}
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegistering && (
              <label className="field" htmlFor="auth-name">
                <span>Name</span>
                <input
                  id="auth-name"
                  value={form.name}
                  onChange={updateField("name")}
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                  placeholder="Ada Lovelace"
                  required
                />
              </label>
            )}

            <label className="field" htmlFor="auth-email">
              <span>Email</span>
              <input
                id="auth-email"
                type="email"
                value={form.email}
                onChange={updateField("email")}
                autoComplete="email"
                placeholder="you@example.com"
                required
              />
            </label>

            <label className="field" htmlFor="auth-password">
              <span>Password</span>
              <input
                id="auth-password"
                type="password"
                value={form.password}
                onChange={updateField("password")}
                minLength={isRegistering ? 8 : undefined}
                maxLength={72}
                autoComplete={isRegistering ? "new-password" : "current-password"}
                placeholder={isRegistering ? "At least 8 characters" : "••••••••"}
                required
              />
            </label>

            <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
              {busy
                ? isRegistering
                  ? "Creating account…"
                  : "Signing in…"
                : isRegistering
                  ? "Create account"
                  : "Sign in"}
            </button>
          </form>

          {error && (
            <p className="alert alert-error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="alert alert-success" role="status">
              {message}
            </p>
          )}

          <button
            type="button"
            className="link-button"
            onClick={() => switchMode(isRegistering ? "login" : "register")}
          >
            {isRegistering
              ? "Already have an account? Sign in"
              : "Need an account? Register"}
          </button>
        </div>
      </section>
    </main>
  );
}
