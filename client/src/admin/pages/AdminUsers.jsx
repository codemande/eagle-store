import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Search, Trash2, Users, ShieldCheck } from "lucide-react";
import AuthContext from "../../context/AuthContext";
import { deleteUser, listUsers } from "../../services/adminService";
import ConfirmDialog from "../components/ConfirmDialog";
import { ErrorState, LoadingRows } from "../components/States";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "customers", label: "Customers" },
  { id: "admins", label: "Admins" },
];

const ROLE_LABELS = { admin: "Admin", demo_admin: "Demo admin" };

const isCustomer = (u) => u.role === "user";

const formatJoined = (iso) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

const initialsOf = (name) =>
  (name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function AdminUsers() {
  const { user: me, showNotice } = useContext(AuthContext);
  const [users, setUsers] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const load = useCallback(() => {
    setError("");
    setUsers(null);
    listUsers().then(setUsers).catch((err) => setError(err.message));
  }, []);

  useEffect(load, [load]);

  const shown = useMemo(() => {
    if (!users) return [];
    const q = query.trim().toLowerCase();
    return users
      .filter((u) => filter === "all" || (filter === "customers" ? isCustomer(u) : !isCustomer(u)))
      .filter((u) => !q || `${u.fullname} ${u.email} ${u.phone}`.toLowerCase().includes(q));
  }, [users, query, filter]);

  const customerCount = users ? users.filter(isCustomer).length : 0;

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteUser(toDelete._id);
      setUsers((list) => list.filter((u) => u._id !== toDelete._id));
      showNotice(`${toDelete.fullname}'s account was deleted.`, { type: "success", title: "User deleted" });
      setToDelete(null);
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  const orderNote = (u) => {
    if (!u?.orderCount) return null;
    return ` Their ${plural(u.orderCount, "order")} stay in Orders for your records, with the name and address saved on the order.`;
  };

  return (
    <div className="adm-page">
      <div className="adm-page-head">
        <div>
          <h1>Users</h1>
          <p className="adm-muted">
            {users ? `${plural(customerCount, "customer account")}, ${plural(users.length - customerCount, "admin")}` : "Loading..."}
          </p>
        </div>
      </div>

      <section className="adm-card">
        <div className="adm-toolbar">
          <label className="adm-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search by name, email or phone"
              aria-label="Search users"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="adm-segment" role="group" aria-label="Account type">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={filter === f.id ? "is-active" : ""}
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {error && <ErrorState message={error} onRetry={load} />}
        {!error && !users && <LoadingRows rows={6} label="Loading users" />}

        {users && users.length > 0 && shown.length === 0 && (
          <p className="adm-empty-inline">No users match your search.</p>
        )}

        {users && users.length === 0 && (
          <div className="adm-state">
            <Users size={32} aria-hidden="true" />
            <p>No accounts yet.</p>
          </div>
        )}

        {shown.length > 0 && (
          <div className="adm-table-wrap">
            <table className="adm-table adm-table--users">
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col">Phone</th>
                  <th scope="col">Joined</th>
                  <th scope="col" className="adm-num">Orders</th>
                  <th scope="col">Email</th>
                  <th scope="col"><span className="adm-sr">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((u) => {
                  const isMe = u._id === me?._id;
                  const canDelete = isCustomer(u) && !isMe;
                  return (
                    <tr key={u._id}>
                      <td data-label="User">
                        <div className="adm-product-cell">
                          <span className="adm-person-avatar" aria-hidden="true">{initialsOf(u.fullname)}</span>
                          <div className="adm-person-text">
                            <span className="adm-person-name">
                              {u.fullname}
                              {isMe && <span className="adm-pill adm-pill--muted">You</span>}
                            </span>
                            <div className="adm-product-meta">
                              <span className="adm-ellipsis">{u.email}</span>
                              {!isCustomer(u) && (
                                <span className="adm-pill adm-pill--role">
                                  <ShieldCheck size={12} aria-hidden="true" /> {ROLE_LABELS[u.role] || u.role}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td data-label="Phone">{u.phone || <span className="adm-muted">None</span>}</td>
                      <td data-label="Joined">{formatJoined(u.createdAt)}</td>
                      <td data-label="Orders" className="adm-num">{u.orderCount ?? "-"}</td>
                      <td data-label="Email">
                        {u.isEmailVerified
                          ? <span className="adm-pill adm-pill--ok">Verified</span>
                          : <span className="adm-pill adm-pill--warn">Not verified</span>}
                      </td>
                      <td className="adm-actions">
                        {canDelete ? (
                          <button
                            type="button"
                            className="adm-icon-btn adm-icon-btn--danger"
                            aria-label={`Delete ${u.fullname}`}
                            title="Delete account"
                            onClick={() => { setDeleteError(""); setToDelete(u); }}
                          >
                            <Trash2 size={17} aria-hidden="true" />
                          </button>
                        ) : (
                          <span
                            className="adm-icon-btn adm-icon-btn--placeholder"
                            title={isMe ? "This is your account" : "Admin accounts can't be deleted"}
                            aria-hidden="true"
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this account?"
        message={
          <>
            <strong>{toDelete?.fullname}</strong> ({toDelete?.email}) will be signed out and their account,
            reviews and wishlist deleted.{orderNote(toDelete)} This can't be undone.
            {deleteError && <span className="adm-dialog-error" role="alert">{deleteError}</span>}
          </>
        }
        confirmLabel="Delete account"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

export default AdminUsers;
