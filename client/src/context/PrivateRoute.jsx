import { useContext } from "react";
import { Navigate, useLocation } from "react-router-dom";
import AuthContext from "./AuthContext";

// Redirects guests to /login and returns them here afterwards.
export const PrivateRoute = ({ children }) => {
  const { user, loading } = useContext(AuthContext);
  const location = useLocation();

  if (loading) return <p>Checking authentication...</p>;
  return user
    ? children
    : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
};
