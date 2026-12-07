import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import PageHero from "../components/orders/PageHero";
import SideMenu from "../user/component/SideMenu";
import HomeDivider2 from "../components/home/HomeDivider2";
import Footer from "../components/Footer";
import OrderTracker from "../components/orders/OrderTracker";
import { formatDate, formatMoney } from "../components/orders/orderFormat";
import { getMyOrders } from "../services/orderService";
import "../user/user.css";
import "../components/orders/Orders.css";
import Seo from "../seo/Seo";
import { OrderErrorState } from "../components/orders/OrderStates";

function MyOrders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");
  const [attemptKey, setAttemptKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getMyOrders()
      .then((list) => { if (!cancelled) setOrders(list); })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [attemptKey]);

  function retry() {
    setError("");
    setAttemptKey((k) => k + 1);
  }

  return (
    <div>
      <Seo title="My Orders" description="Your Eagle Store orders." noindex />
      <PageHero image="/account-header.jpg" kicker="ORDERS" title="Your Orders" />

      <div className="user-container orders-layout">
        <SideMenu />

        <div className="user-second-container">
          <div className="user-second-header">
            <p>My Orders</p>
          </div>
          <hr />

          {!orders && !error && (
            <div className="orders-list" aria-busy="true" aria-label="Loading your orders">
              {[0, 1, 2].map((i) => (
                <div className="orders-row orders-row--skeleton" key={i} aria-hidden="true">
                  <div className="skeleton-stack">
                    <span className="skeleton skeleton-line" style={{ width: 70, height: 14 }} />
                    <span className="skeleton skeleton-line" style={{ width: 50 }} />
                  </div>
                  <span className="skeleton skeleton-line orders-row-date" style={{ width: 90 }} />
                  <div className="skeleton-stack">
                    <span className="skeleton skeleton-line" style={{ width: 80, height: 20, borderRadius: 999 }} />
                    <span className="skeleton skeleton-line" style={{ width: 60 }} />
                  </div>
                  <span />
                </div>
              ))}
            </div>
          )}
          {error && (
            <div className="orders-empty">
              <OrderErrorState
                title="We couldn't load your orders"
                message={error}
                onRetry={retry}
                backTo="/shop"
                backLabel="Continue shopping"
              />
            </div>
          )}

          {orders && orders.length === 0 && (
            <div className="orders-empty">
              <p>You haven't placed any orders yet.</p>
              <Link to="/shop" className="order-btn">Start shopping</Link>
            </div>
          )}

          {orders && orders.length > 0 && (
            <div className="orders-list">
              {orders.map((order) => {
                const count = order.items.reduce((sum, i) => sum + i.quantity, 0);
                return (
                  <Link to={`/orders/${order._id}`} className="orders-row" key={order._id}>
                    <div>
                      <div className="orders-row-number">#{order.orderNumber}</div>
                      <div className="orders-row-meta">
                        {count} {count === 1 ? "item" : "items"}
                      </div>
                    </div>
                    <div className="orders-row-date order-muted">{formatDate(order.createdAt)}</div>
                    <div className="orders-row-status">
                      <OrderTracker order={order} compact />
                      <div className="orders-row-meta orders-row-total">{formatMoney(order.total)}</div>
                    </div>
                    <ChevronRight size={20} aria-hidden="true" className="order-muted" />
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <HomeDivider2 />
      <Footer />
    </div>
  );
}

export default MyOrders;
