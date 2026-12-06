import axios from "axios";
import { startLoading, stopLoading } from "./loadingBus";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:4100";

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
apiClient.interceptors.request.use((config) => {
  startLoading();
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    stopLoading();
    return response;
  },
  async (error) => {
    stopLoading();
    const original = error.config;
    const status = error.response?.status;
    const url = original?.url || "";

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
