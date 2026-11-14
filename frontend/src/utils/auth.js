import { TOKEN_KEY } from "../api/api";

/**
 * Reads the JWT subject for display only. The token is still verified by the
 * backend; nothing here is trusted for authorization decisions.
 */
export function readTokenEmail() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return "";

  try {
    const payload = token.split(".")[1];
    if (!payload) return "";

    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = JSON.parse(atob(normalized));
    return typeof decoded.sub === "string" ? decoded.sub : "";
  } catch {
    return "";
  }
}

export function initialsFromEmail(email) {
  if (!email) return "AS";

  const local = email.split("@")[0] ?? "";
  const parts = local.split(/[._-]+/).filter(Boolean);

  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  return local.slice(0, 2).toUpperCase() || "AS";
}
