import axios from "axios";
import { startLoading, stopLoading } from "./loadingBus";
import { watchRequest } from "./serverWake";

// In production the client calls its own /api path, which vercel.json proxies
// to the API. This keeps auth cookies first-party (required by Safari).
const USE_PROXY = import.meta.env.VITE_USE_API_PROXY === "true";
const API_BASE_URL = USE_PROXY ? "" : import.meta.env.VITE_API_URL || "http://localhost:4100";

// Auth tokens live in httpOnly cookies; client code never reads them.
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

// A 401 from these must not trigger a refresh.
const NO_REFRESH = ["/api/v1/auth/login", "/api/v1/auth/refresh-token", "/api/v1/auth/logout"];

export const SESSION_EXPIRED_EVENT = "auth:session-expired";

// Dispatched when the server rejects a demo admin write (403 DEMO_READ_ONLY).
export const DEMO_READ_ONLY_EVENT = "auth:demo-read-only";

// Concurrent 401s share a single refresh request.
let refreshing = null;

function refreshSession() {
  if (!refreshing) {
    refreshing = apiClient
      .post("/api/v1/auth/refresh-token", {})
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

// On 401, refresh the session once and retry the request.
// silent: true (background polling) skips the top progress bar and the
// "waking the server" notice.
apiClient.interceptors.request.use((config) => {
  if (config.silent) return config;
  startLoading();
  config._stopWatch = watchRequest();
  return config;
});

const finish = (config) => {
  if (config?.silent) return;
  stopLoading();
  config?._stopWatch?.();
};

apiClient.interceptors.response.use(
  (response) => {
    finish(response.config);
    return response;
  },
  async (error) => {
    finish(error.config);
    const original = error.config;
    const status = error.response?.status;
    const url = original?.url || "";

    if (status === 403 && error.response?.data?.code === "DEMO_READ_ONLY") {
      window.dispatchEvent(
        new CustomEvent(DEMO_READ_ONLY_EVENT, { detail: error.response.data.message })
      );
      return Promise.reject(error);
    }

    if (
      status !== 401 ||
      !original ||
      original._retried ||
      NO_REFRESH.some((path) => url.includes(path))
    ) {
      return Promise.reject(error);
    }

    original._retried = true;
    try {
      await refreshSession();
    } catch {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      return Promise.reject(error);
    }
    return apiClient(original);
  }
);

export default apiClient;
