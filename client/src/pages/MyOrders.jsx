import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import PageHero from "../components/orders/PageHero";
import SideMenu from "../user/component/SideMenu";
import HomeDivider2 from "../components/home/HomeDivider2";
import Footer from "../components/Footer";
import OrderStatus from "../components/orders/OrderStatus";
import { formatDate, formatMoney } from "../components/orders/orderFormat";
import { getMyOrders } from "../services/orderService";
import "../user/user.css";
import "../components/orders/Orders.css";

function MyOrders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getMyOrders()
      .then(setOrders)
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div>
      <PageHero image="/account-header.jpg" kicker="ORDERS" title="Your Orders" />

      <div className="user-container orders-layout">
        <SideMenu />

        <div className="user-second-container">
          <div className="user-second-header">
            <p>My Orders</p>
          </div>
          <hr />

          {!orders && !error && <p className="orders-empty">Loading your orders...</p>}
          {error && <p className="orders-empty order-error" role="alert">{error}</p>}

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
                    <div>
                      <OrderStatus status={order.status} />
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
