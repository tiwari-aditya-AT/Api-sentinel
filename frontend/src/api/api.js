import axios from "axios";

export const TOKEN_KEY = "api-sentinel-token";
export const UNAUTHORIZED_EVENT = "api-sentinel:unauthorized";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080/api/v1",
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const path = error.config?.url ?? "";
    const isAuthRequest = path.includes("/auth/");

    // An expired or revoked token should return the user to the sign-in page.
    if (status === 401 && !isAuthRequest) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }

    return Promise.reject(error);
  },
);

export function getApiErrorMessage(
  error,
  fallback = "Something went wrong. Please try again.",
) {
  if (!error?.response) {
    return "Cannot reach the API. Check that the backend is running.";
  }

  const { data, status } = error.response;

  if (data && typeof data === "object" && data.errors) {
    const messages = Object.values(data.errors).filter(Boolean);
    if (messages.length > 0) return messages.join(" ");
  }

  if (typeof data === "string" && data.trim()) {
    return data;
  }

  return data?.detail || data?.message || `${fallback} (HTTP ${status})`;
}

export default api;
