import axios from "axios";
import { startLoading, stopLoading } from "./loadingBus";
import { watchRequest } from "./serverWake";

// Where the API lives.
// - Development: VITE_API_URL (default http://localhost:4100).
// - Live on Vercel: VITE_USE_API_PROXY=true, so the site calls its OWN
//   address (/api/...) and vercel.json forwards those calls to the Render
//   server. The login cookies are then first-party, which Safari and
//   privacy-focused browsers require (they block cookies from another site).
const USE_PROXY = import.meta.env.VITE_USE_API_PROXY === "true";
const API_BASE_URL = USE_PROXY ? "" : import.meta.env.VITE_API_URL || "http://localhost:4100";

// One shared axios instance for the whole site.
// withCredentials sends the httpOnly login cookies (accessToken, refreshToken)
// with every request. The site's code never sees or stores the tokens.
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

// These calls must not trigger an automatic refresh (it would loop or make
// no sense, e.g. a wrong password also answers 401).
const NO_REFRESH = ["/api/v1/auth/login", "/api/v1/auth/refresh-token", "/api/v1/auth/logout"];

// Fired when the session can't be renewed; AuthProvider listens and logs out.
export const SESSION_EXPIRED_EVENT = "auth:session-expired";

// Fired when the read-only demo admin tries to change something and the
// server refuses (403, code DEMO_READ_ONLY). AuthProvider shows a toast.
export const DEMO_READ_ONLY_EVENT = "auth:demo-read-only";

// If several requests fail at once, they all wait for one refresh call.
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

// The access token cookie is short-lived. When a request comes back 401,
// ask the server for new cookies with the refresh token, then try once more.
// Every request shows the top progress bar until it finishes.
// Slow requests (the free server waking up) also show a short note.
apiClient.interceptors.request.use((config) => {
  startLoading();
  config._stopWatch = watchRequest();
  return config;
});

const finish = (config) => {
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
