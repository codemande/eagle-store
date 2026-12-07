import { useState, useEffect, useRef, useCallback } from "react";
import apiClient, { SESSION_EXPIRED_EVENT, DEMO_READ_ONLY_EVENT } from "../services/apiClient";
import { startDemoSession } from "../services/demoService";
import AuthContext from "./AuthContext";
import Notice from "../components/notice/Notice";

const AUTH_PATH = "/api/v1/auth";

// Pulls the server's message out of a failed request.
const errorMessage = (error, fallback) =>
  error.response?.data?.message || error.response?.data?.error || fallback;

// Keys older versions of the site may have left in browser storage. Login
// now lives only in httpOnly cookies, so these are wiped on every load.
// How long the "logged out" notice stays up.
const NOTICE_MS = 5000;

const LEGACY_KEYS = ["user", "token", "accessToken", "refreshToken", "authToken"];

function clearLegacyStorage() {
  for (const key of LEGACY_KEYS) {
    try {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    } catch {
      // Storage can be blocked (private mode); nothing to clear then.
    }
  }
}

export const AuthProvider = ({ children }) => {

  // `user` is the plain user object: { _id, email, fullname, phone, role, ... }
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Site-wide notice (e.g. after logout). It lives here, not in the Header,
  // because every page has its own Header and the page changes on logout.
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

    // On page load, ask the server who is logged in. The login cookies are
    // sent automatically; if the access token has expired, apiClient swaps
    // the refresh token for new cookies and asks again.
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

    // The session ran out mid-visit (refresh token expired or revoked).
    const onExpired = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  // The read-only demo admin tried to save something: friendly toast.
  useEffect(() => {
    const onDemoBlocked = (event) =>
      showNotice(event.detail || "Demo mode is read-only: changes aren't saved.");
    window.addEventListener(DEMO_READ_ONLY_EVENT, onDemoBlocked);
    return () => window.removeEventListener(DEMO_READ_ONLY_EVENT, onDemoBlocked);
  }, [showNotice]);

  // Returns { ok, message } so the login page knows whether to move on.
  async function login(email, password) {
    try {
      const res = await apiClient.post(`${AUTH_PATH}/login`, { email, password });
      setUser(res.data.data.user);
      return { ok: true, message: res.data.message };
    } catch (error) {
      return { ok: false, message: errorMessage(error, "Login failed") };
    }
  }

  // "Try the admin demo": logs in as the shared read-only demo admin.
  async function loginAsDemo() {
    const result = await startDemoSession();
    if (result.ok) setUser(result.user);
    return result;
  }

  // Logs out and shows the server's message in the notice bar.
  async function logout() {
    let message;
    try {
      const res = await apiClient.post(`${AUTH_PATH}/logout`, {});
      message = res.data.message || "You have been logged out";
    } catch (error) {
      message = errorMessage(error, "Logout failed");
    } finally {
      // Log out locally even if the server call failed.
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
