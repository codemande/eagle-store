import { useState, useEffect } from "react";
import apiClient, { SESSION_EXPIRED_EVENT } from "../services/apiClient";
import AuthContext from "./AuthContext";

const AUTH_PATH = "/api/v1/auth";

// Pulls the server's message out of a failed request.
const errorMessage = (error, fallback) =>
  error.response?.data?.message || error.response?.data?.error || fallback;

// Keys older versions of the site may have left in browser storage. Login
// now lives only in httpOnly cookies, so these are wiped on every load.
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

  async function logout() {
    try {
      const res = await apiClient.post(`${AUTH_PATH}/logout`, {});
      return res.data.message;
    } catch (error) {
      return errorMessage(error, "Logout failed");
    } finally {
      // Log out locally even if the server call failed.
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider value={{ user, setUser, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};
