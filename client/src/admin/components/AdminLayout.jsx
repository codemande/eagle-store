import { useContext } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { LayoutDashboard, Package, ReceiptText, Inbox, Users, Store, LogOut, Eye } from "lucide-react";
import AuthContext from "../../context/AuthContext";
import { isDemoAdmin, isFullAdmin } from "../../context/roles";
import useUnreadCount from "../inbox/useUnreadCount";
import "../Admin.css";

const NAV = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/products", label: "Products", icon: Package },
  { to: "/admin/orders", label: "Orders", icon: ReceiptText },
  { to: "/admin/inbox", label: "Inbox", icon: Inbox, badge: "unread" },
  // Not shown to the demo admin.
  { to: "/admin/users", label: "Users", icon: Users, fullAdminOnly: true },
];

function AdminLayout() {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const unread = useUnreadCount();

  async function handleLogout() {
    navigate("/");
    await logout();
  }

  const initials = (user?.fullname || "A")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="adm-shell">
      <aside className="adm-sidebar">
        <Link to="/admin" className="adm-brand">
          <img src="/plant-logo.png" alt="" loading="lazy" decoding="async" width="256" height="256" />
          <span>
            Eagle Store
            <small>Admin</small>
          </span>
        </Link>

        <nav className="adm-nav" aria-label="Admin">
          {NAV.filter((item) => !item.fullAdminOnly || isFullAdmin(user)).map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} end={item.end} className="adm-nav-link">
                <Icon size={19} strokeWidth={1.75} aria-hidden="true" />
                <span>{item.label}</span>
                {item.badge && unread > 0 && (
                  <span className="adm-nav-badge" aria-label={`${unread} unread`}>{unread > 99 ? "99+" : unread}</span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="adm-sidebar-foot">
          <Link to="/" className="adm-nav-link">
            <Store size={19} strokeWidth={1.75} aria-hidden="true" />
            <span>View store</span>
          </Link>
          <div className="adm-user">
            <span className="adm-avatar" aria-hidden="true">{initials}</span>
            <span className="adm-user-text">
              <strong>{user?.fullname}</strong>
              <small>{user?.email}</small>
            </span>
            <button type="button" className="adm-icon-btn" aria-label="Log out" title="Log out" onClick={handleLogout}>
              <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      <main className="adm-main">
        {isDemoAdmin(user) && (
          <div className="adm-demo-banner" role="note">
            <Eye size={18} strokeWidth={1.75} aria-hidden="true" />
            <p>
              <strong>Demo mode: read-only.</strong>{" "}
              Look around freely. Saving, deleting and uploading are switched off, and customer details are masked.
            </p>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}

export default AdminLayout;
