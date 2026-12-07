import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Package, ReceiptText, DollarSign, Truck, Plus, ArrowRight } from "lucide-react";
import { listMessages } from "../../services/inboxService";
import { initials, shortDate } from "../inbox/inboxFormat";
import OrderStatus from "../../components/orders/OrderStatus";
import { formatDate, formatMoney } from "../../components/orders/orderFormat";
import { listAllOrders, listProducts } from "../../services/adminService";
import { ErrorState, LoadingRows } from "../components/States";

// Revenue counts paid, shipped and delivered orders.
const EARNING = ["paid", "shipped", "delivered"];

function AdminOverview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    setData(null);
    // The inbox is optional here: if it fails, the rest of the overview still shows.
    Promise.all([listProducts(), listAllOrders(), listMessages({ view: "inbox" }).catch(() => null)])
      .then(([products, orders, inbox]) => setData({ products, orders, inbox }))
      .catch((err) => setError(err.message));
  }, []);

  useEffect(load, [load]);

  const stats = data && {
    products: data.products.length,
    orders: data.orders.length,
    revenue: data.orders.filter((o) => EARNING.includes(o.status)).reduce((sum, o) => sum + o.total, 0),
    toShip: data.orders.filter((o) => o.status === "paid").length,
  };

  const cards = stats
    ? [
        { label: "Revenue", value: formatMoney(stats.revenue), icon: DollarSign, note: "Paid, shipped and delivered" },
        { label: "Orders", value: stats.orders, icon: ReceiptText, note: "All time" },
        { label: "Ready to ship", value: stats.toShip, icon: Truck, note: "Paid, not shipped yet", to: "/admin/orders?status=paid" },
        { label: "Products", value: stats.products, icon: Package, note: "In the shop", to: "/admin/products" },
      ]
    : [];

  return (
    <div className="adm-page">
      <div className="adm-page-head">
        <div>
          <h1>Overview</h1>
          <p className="adm-muted">How the store is doing at a glance.</p>
        </div>
        <Link to="/admin/products/new" className="adm-btn adm-btn--primary">
          <Plus size={18} aria-hidden="true" /> Add product
        </Link>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}

      {!error && (
        <div className="adm-stats">
          {(stats ? cards : Array.from({ length: 4 }, () => null)).map((c, i) =>
            c ? (
              <StatCard key={c.label} {...c} />
            ) : (
              <div key={i} className="adm-stat"><span className="adm-skel adm-skel--line" /><span className="adm-skel adm-skel--big" /></div>
            )
          )}
        </div>
      )}

      {!error && (
        <section className="adm-card">
          <div className="adm-card-head">
            <h2>Latest orders</h2>
            <Link to="/admin/orders" className="adm-link">
              All orders <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          {!data && <LoadingRows rows={4} />}
          {data && data.orders.length === 0 && (
            <p className="adm-empty-inline">No orders yet. They will show up here as soon as someone checks out.</p>
          )}
          {data && data.orders.length > 0 && (
            <ul className="adm-recent">
              {data.orders.slice(0, 5).map((o) => (
                <li key={o._id}>
                  <Link to={`/admin/orders?open=${o._id}`} className="adm-recent-row">
                    <span className="adm-recent-main">
                      <strong>#{o.orderNumber}</strong>
                      <small>{o.customer?.fullname || o.shippingAddress?.name || "Customer"} · {formatDate(o.createdAt)}</small>
                    </span>
                    <OrderStatus status={o.status} />
                    <span className="adm-recent-total">{formatMoney(o.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {!error && data?.inbox && !data.inbox.setupNeeded && (
        <section className="adm-card">
          <div className="adm-card-head">
            <h2>
              Latest messages
              {data.inbox.counts.unread > 0 && <span className="adm-tab-count adm-card-count">{data.inbox.counts.unread} unread</span>}
            </h2>
            <Link to="/admin/inbox" className="adm-link">
              Open inbox <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          {data.inbox.messages.length === 0 ? (
            <p className="adm-empty-inline">No messages yet. Messages from the Contact page land in your inbox.</p>
          ) : (
            <ul className="adm-recent">
              {data.inbox.messages.slice(0, 4).map((m) => (
                <li key={m._id}>
                  <Link to={`/admin/inbox?open=${m._id}`} className="adm-recent-row adm-recent-row--message">
                    <span className="adm-inbox-avatar" aria-hidden="true">{initials(m.name)}</span>
                    <span className="adm-recent-main">
                      <strong>
                        {!m.readAt && <span className="adm-inbox-dot adm-inline-dot" aria-hidden="true" />}
                        {m.name}
                        {!m.readAt && <span className="adm-sr"> (unread)</span>}
                      </strong>
                      <small>{m.message}</small>
                    </span>
                    <span className="adm-recent-total adm-muted">{shortDate(m.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function StatCard({ label, value, icon, note, to }) {
  const Icon = icon;
  const body = (
    <>
      <span className="adm-stat-icon"><Icon size={20} aria-hidden="true" /></span>
      <span className="adm-stat-label">{label}</span>
      <span className="adm-stat-value">{value}</span>
      <span className="adm-stat-note">{note}</span>
    </>
  );
  return to ? <Link to={to} className="adm-stat adm-stat--link">{body}</Link> : <div className="adm-stat">{body}</div>;
}

export default AdminOverview;
