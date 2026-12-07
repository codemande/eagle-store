// "demo_admin" can view the dashboard; the server rejects all its writes.
export const isDemoAdmin = (user) => user?.role === "demo_admin";
export const canViewAdmin = (user) => user?.role === "admin" || isDemoAdmin(user);
// Real admins only: pages the demo admin must not see at all (customer accounts).
export const isFullAdmin = (user) => user?.role === "admin";
