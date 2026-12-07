import { useContext } from "react";
import { Navigate } from "react-router-dom";
import AuthContext from "./AuthContext";
import { isFullAdmin } from "./roles";

// Inside the admin dashboard: pages the read-only demo admin must not open at
// all (customer accounts). UI guard only; the server refuses them too.
export const FullAdminRoute = ({ children }) => {
  const { user } = useContext(AuthContext);
  if (!isFullAdmin(user)) return <Navigate to="/admin" replace />;
  return children;
};
