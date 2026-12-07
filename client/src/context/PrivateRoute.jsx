import { useContext } from "react";
import { Navigate, useLocation } from "react-router-dom";
import AuthContext from "./AuthContext";
import PageLoader from "../components/loading/PageLoader";

// Redirects guests to /login and returns them here afterwards.
// `fallback` shows while the sign-in check runs (defaults to the page loader).
export const PrivateRoute = ({ children, fallback }) => {
  const { user, loading } = useContext(AuthContext);
  const location = useLocation();

  if (loading) return fallback ?? <PageLoader label="Checking your sign-in…" />;
  return user
    ? children
    : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
};
