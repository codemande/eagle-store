import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Package, ReceiptText, DollarSign, Truck, Plus, ArrowRight } from "lucide-react";
import OrderStatus from "../../components/orders/OrderStatus";
import { formatDate, formatMoney } from "../../components/orders/orderFormat";
import { listAllOrders, listProducts } from "../../services/adminService";
import { ErrorState, LoadingRows } from "../components/States";

// Orders that brought in money (paid, and anything after paid except cancelled).
const EARNING = ["paid", "shipped", "delivered"];

function AdminOverview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    setData(null);
    Promise.all([listProducts(), listAllOrders()])
      .then(([products, orders]) => setData({ products, orders }))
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
