import { useContext } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import AuthContext from "./AuthContext";
import { canViewAdmin } from "./roles";
import "../admin/Admin.css";

// Admin-only pages. Not logged in: go to /login (and come back afterwards).
// Logged in without the admin role: a friendly "admins only" page.
// The shared demo admin gets in too, read-only (the server refuses its writes).
// This only hides the pages; the server checks the role on every admin call.
export const AdminRoute = ({ children }) => {
  const { user, loading } = useContext(AuthContext);
  const location = useLocation();

  if (loading) {
    return (
      <div className="adm-fullpage">
        <span className="adm-spinner" aria-hidden="true" />
        <p>Checking your account...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  // Real admins, and the read-only demo admin ("Try the admin demo").
  if (!canViewAdmin(user)) {
    return (
      <div className="adm-fullpage">
        <ShieldAlert size={40} aria-hidden="true" className="adm-fullpage-icon" />
        <h1>Admins only</h1>
        <p>Your account doesn't have access to the store dashboard.</p>
        <Link to="/" className="adm-btn adm-btn--primary">Back to the store</Link>
      </div>
    );
  }

  return children;
};
