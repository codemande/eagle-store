import { useState, useEffect, useRef, useCallback } from "react";
import apiClient, { SESSION_EXPIRED_EVENT, DEMO_READ_ONLY_EVENT } from "../services/apiClient";
import { startDemoSession } from "../services/demoService";
import AuthContext from "./AuthContext";
import Notice from "../components/notice/Notice";

const AUTH_PATH = "/api/v1/auth";

const errorMessage = (error, fallback) =>
  error.response?.data?.message || error.response?.data?.error || fallback;

const NOTICE_MS = 5000;

// Auth now lives in httpOnly cookies; clear tokens left by older versions.
const LEGACY_KEYS = ["user", "token", "accessToken", "refreshToken", "authToken"];

function clearLegacyStorage() {
  for (const key of LEGACY_KEYS) {
    try {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    } catch {
      // Storage may be blocked (private mode).
    }
  }
}

export const AuthProvider = ({ children }) => {

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Lives here rather than in Header so it survives navigation on logout.
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef(null);

  const dismissNotice = useCallback(() => {
    clearTimeout(noticeTimer.current);
    setNotice("");
  }, []);

  const showNotice = useCallback((message) => {
    clearTimeout(noticeTimer.current);
    setNotice(message);
    noticeTimer.current = setTimeout(() => setNotice(""), NOTICE_MS);
  }, []);

  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  useEffect(() => {
    clearLegacyStorage();

    // Restore the session; apiClient refreshes an expired access token.
    async function restoreSession() {
      try {
        const res = await apiClient.get(`${AUTH_PATH}/current-user`);
        setUser(res.data.data);
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    restoreSession();

    const onExpired = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  useEffect(() => {
    const onDemoBlocked = (event) =>
      showNotice(event.detail || "Demo mode is read-only: changes aren't saved.");
    window.addEventListener(DEMO_READ_ONLY_EVENT, onDemoBlocked);
    return () => window.removeEventListener(DEMO_READ_ONLY_EVENT, onDemoBlocked);
  }, [showNotice]);

  async function login(email, password) {
    try {
      const res = await apiClient.post(`${AUTH_PATH}/login`, { email, password });
      setUser(res.data.data.user);
      return { ok: true, message: res.data.message };
    } catch (error) {
      return { ok: false, message: errorMessage(error, "Login failed") };
    }
  }

  async function loginAsDemo() {
    const result = await startDemoSession();
    if (result.ok) setUser(result.user);
    return result;
  }

  async function logout() {
    let message;
    try {
      const res = await apiClient.post(`${AUTH_PATH}/logout`, {});
      message = res.data.message || "You have been logged out";
    } catch (error) {
      message = errorMessage(error, "Logout failed");
    } finally {
      // Clear local state even if the request failed.
      setUser(null);
    }
    showNotice(message);
    return message;
  }

  return (
    <AuthContext.Provider value={{ user, setUser, login, loginAsDemo, logout, loading, showNotice }}>
      <Notice message={notice} onClose={dismissNotice} />
      {children}
    </AuthContext.Provider>
  );
};
