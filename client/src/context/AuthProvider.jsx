import { useState, useEffect } from "react";
import axios from "axios";
import AuthContext from "./AuthContext";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:4100";
const AUTH_URL = `${API_BASE_URL}/api/v1/auth`;

// Pulls the server's message out of a failed request.
const errorMessage = (error, fallback) =>
  error.response?.data?.message || error.response?.data?.error || fallback;

export const AuthProvider = ({ children }) => {

  // `user` is the plain user object: { _id, email, fullname, phone, role, ... }
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // On page load, ask the server who is logged in. The login cookies are sent
  // automatically. If the short-lived access token has expired, swap the
  // refresh token for a new one and ask again.
  useEffect(() => {
    async function fetchCurrentUser() {
      const res = await axios.get(`${AUTH_URL}/current-user`, { withCredentials: true });
      return res.data.data;
    }

    async function restoreSession() {
      try {
        setUser(await fetchCurrentUser());
      } catch (error) {
        if (error.response?.status !== 401) {
          setUser(null);
          return;
        }
        try {
          await axios.post(`${AUTH_URL}/refresh-token`, {}, { withCredentials: true });
          setUser(await fetchCurrentUser());
        } catch {
          setUser(null);
        }
      } finally {
        setLoading(false);
      }
    }

    // Older versions saved the user here; the cookies are the source of truth now.
    localStorage.removeItem("user");
    restoreSession();
  }, []);

  // Returns { ok, message } so the login page knows whether to move on.
  async function login(email, password) {
    try {
      const res = await axios.post(
        `${AUTH_URL}/login`,
        { email, password },
        { withCredentials: true }
      );
      setUser(res.data.data.user);
      return { ok: true, message: res.data.message };
    } catch (error) {
      return { ok: false, message: errorMessage(error, "Login failed") };
    }
  }

  async function logout() {
    try {
      const res = await axios.post(`${AUTH_URL}/logout`, {}, { withCredentials: true });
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
