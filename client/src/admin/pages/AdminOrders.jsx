import { Fragment, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronDown, Search, ReceiptText } from "lucide-react";
import AuthContext from "../../context/AuthContext";
import OrderItems from "../../components/orders/OrderItems";
import { STATUS_LABELS, formatDate, formatMoney } from "../../components/orders/orderFormat";
import { listAllOrders, updateOrderStatus } from "../../services/adminService";
import ConfirmDialog from "../components/ConfirmDialog";
import { ErrorState, LoadingRows } from "../components/States";

const STATUSES = ["pending", "paid", "shipped", "delivered", "cancelled"];
const FILTERS = ["all", ...STATUSES];

function AdminOrders() {
  const { showNotice } = useContext(AuthContext);
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.includes(params.get("status")) ? params.get("status") : "all";
  const [openId, setOpenId] = useState(params.get("open"));

  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [savingId, setSavingId] = useState(null);
  const [pendingCancel, setPendingCancel] = useState(null);

  const load = useCallback(() => {
    setError("");
    setOrders(null);
    listAllOrders().then(setOrders).catch((err) => setError(err.message));
  }, []);

  useEffect(load, [load]);

  const counts = useMemo(() => {
    const c = { all: orders?.length || 0 };
    for (const s of STATUSES) c[s] = orders?.filter((o) => o.status === s).length || 0;
    return c;
  }, [orders]);

  const shown = useMemo(() => {
    if (!orders) return [];
    const q = query.trim().toLowerCase().replace(/^#/, "");
    return orders
      .filter((o) => filter === "all" || o.status === filter)
      .filter((o) => {
        if (!q) return true;
        const who = `${o.orderNumber} ${o.customer?.fullname || ""} ${o.customer?.email || ""} ${o.shippingAddress?.name || ""} ${o.shippingAddress?.email || ""}`;
        return who.toLowerCase().includes(q);
      });
  }, [orders, filter, query]);

  function setFilter(next) {
    const p = new URLSearchParams(params);
    if (next === "all") p.delete("status"); else p.set("status", next);
    p.delete("open");
    setParams(p, { replace: true });
  }

  async function changeStatus(order, status) {
    if (status === order.status) return;
    setSavingId(order._id);
    try {
      const updated = await updateOrderStatus(order._id, status);
      setOrders((list) => list.map((o) => (o._id === order._id ? { ...o, ...updated, customer: o.customer } : o)));
      showNotice(`Order #${order.orderNumber} is now ${STATUS_LABELS[status]}.`, {
        type: "success",
        title: "Order updated",
      });
    } catch (err) {
      showNotice(err.message, { type: "error", title: "Couldn't update order" });
    } finally {
      setSavingId(null);
    }
  }

  function onSelect(order, status) {
    if (status === "cancelled") setPendingCancel(order);
    else changeStatus(order, status);
  }

  return (
    <div className="adm-page">
      <div className="adm-page-head">
        <div>
          <h1>Orders</h1>
          <p className="adm-muted">Move orders along as you pack and ship them. Customers see the new status in My Orders.</p>
        </div>
      </div>

      <div className="adm-tabs" role="tablist" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            className={filter === f ? "is-active" : ""}
            onClick={() => setFilter(f)}
          >
            {f === "all" ? "All" : STATUS_LABELS[f]}
            {orders && <span className="adm-tab-count">{counts[f]}</span>}
          </button>
        ))}
      </div>

      <section className="adm-card">
        <div className="adm-toolbar">
          <label className="adm-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search by order #, name or email"
              aria-label="Search orders"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>

        {error && <ErrorState message={error} onRetry={load} />}
        {!error && !orders && <LoadingRows rows={6} label="Loading orders" />}

        {orders && shown.length === 0 && (
          <div className="adm-state">
            <ReceiptText size={32} aria-hidden="true" />
            <p>
              {orders.length === 0
                ? "No orders yet. Place a test order in the shop to see it here."
                : "No orders match this filter."}
            </p>
          </div>
        )}

        {shown.length > 0 && (
          <div className="adm-table-wrap">
            <table className="adm-table adm-table--orders">
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Customer</th>
                  <th scope="col" className="adm-num">Total</th>
                  <th scope="col">Status</th>
                  <th scope="col"><span className="adm-sr">Details</span></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((o) => {
                  const open = openId === o._id;
                  const count = o.items.reduce((sum, i) => sum + i.quantity, 0);
                  const name = o.customer?.fullname || o.shippingAddress?.name || "Customer";
                  const email = o.customer?.email || o.shippingAddress?.email || "";
                  return (
                    <Fragment key={o._id}>
                      <tr className={open ? "is-open" : ""}>
                        <td data-label="Order">
                          <strong>#{o.orderNumber}</strong>
                          <div className="adm-product-meta">{formatDate(o.createdAt)} · {count} {count === 1 ? "item" : "items"}</div>
                        </td>
                        <td data-label="Customer">
                          <div className="adm-customer">
                            <div className="adm-ellipsis">{name}</div>
                            <div className="adm-product-meta adm-ellipsis">{email}</div>
                          </div>
                        </td>
                        <td data-label="Total" className="adm-num"><strong>{formatMoney(o.total)}</strong></td>
                        <td data-label="Status">
                          <div className="adm-status-cell">
                            <select
                              className={`adm-status-select adm-status-select--${o.status}`}
                              value={o.status}
                              aria-label={`Change status of order ${o.orderNumber}`}
                              disabled={savingId === o._id}
                              onChange={(e) => onSelect(o, e.target.value)}
                            >
                              {STATUSES.map((s) => (
                                <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                              ))}
                            </select>
                            {savingId === o._id && <span className="adm-spinner adm-spinner--sm" aria-label="Saving" />}
                          </div>
                        </td>
                        <td className="adm-actions">
                          <button
                            type="button"
                            className={`adm-icon-btn adm-expand${open ? " is-open" : ""}`}
                            aria-expanded={open}
                            aria-label={open ? "Hide details" : "Show details"}
                            onClick={() => setOpenId(open ? null : o._id)}
                          >
                            <ChevronDown size={18} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                      {open && (
                        <tr className="adm-detail-row">
                          <td colSpan={5}>
                            <OrderDetails order={o} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={!!pendingCancel}
        title="Cancel this order?"
        message={`Order #${pendingCancel?.orderNumber} will be marked as cancelled. No money is refunded automatically (this store uses test payments). You can change the status back later.`}
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        onConfirm={() => { const o = pendingCancel; setPendingCancel(null); changeStatus(o, "cancelled"); }}
        onCancel={() => setPendingCancel(null)}
      />
    </div>
  );
}

function OrderDetails({ order }) {
  const ship = order.shippingAddress || {};
  return (
    <div className="adm-order-detail">
      <div>
        <h3>Items</h3>
        <OrderItems order={order} />
      </div>
      <div>
        <h3>Ship to</h3>
        <p><strong>{ship.name}</strong></p>
        <p>{ship.address}</p>
        <p className="adm-muted">{ship.phone}</p>
        <p className="adm-muted">{ship.email}</p>
        <h3 className="adm-mt">Payment</h3>
        <p>
          {order.paidAt
            ? <>Paid {formatDate(order.paidAt)} {order.paymentProvider === "stripe" ? "with Stripe (test mode)" : "(demo payment)"}</>
            : "Not paid yet"}
        </p>
      </div>
    </div>
  );
}

export default AdminOrders;
