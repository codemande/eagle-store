import { useContext } from "react";
import { Navigate, useLocation } from "react-router-dom";
import AuthContext from "./AuthContext";

// Members-only pages. Not logged in: go to /login, and remember the page so
// the login form can send the user straight back to it afterwards.
export const PrivateRoute = ({ children }) => {
  const { user, loading } = useContext(AuthContext);
  const location = useLocation();

  if (loading) return <p>Checking authentication...</p>;
  return user
    ? children
    : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
};
