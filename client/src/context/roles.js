// Who may see the admin dashboard.
// "demo_admin" is the shared read-only demo account ("Try the admin demo" on
// the login page): it can look at everything, but the server refuses every
// change it tries.
export const isDemoAdmin = (user) => user?.role === "demo_admin";
export const canViewAdmin = (user) => user?.role === "admin" || isDemoAdmin(user);
