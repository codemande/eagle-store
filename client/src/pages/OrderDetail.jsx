import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import PageHero from "../components/orders/PageHero";
import SideMenu from "../user/component/SideMenu";
import HomeDivider2 from "../components/home/HomeDivider2";
import Footer from "../components/Footer";
import OrderItems from "../components/orders/OrderItems";
import OrderStatus from "../components/orders/OrderStatus";
import OrderTracker from "../components/orders/OrderTracker";
import { formatDate } from "../components/orders/orderFormat";
import { getOrder, goToPayment, payForOrder } from "../services/orderService";
import "../user/user.css";
import "../components/orders/Orders.css";
import Seo from "../seo/Seo";
import Spinner from "../components/loading/Spinner";
import { ItemsSkeleton, OrderErrorState, TrackerSkeleton } from "../components/orders/OrderStates";

const PAID_WITH = {
  stripe: "Card (Stripe test mode)",
  demo: "Demo payment (no money charged)",
};

function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);
  const [attemptKey, setAttemptKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getOrder(id)
      .then((o) => { if (!cancelled) setOrder(o); })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [id, attemptKey]);

  function retry() {
    setError("");
    setAttemptKey((k) => k + 1);
  }

  // Pending orders can be paid again.
  async function handlePay() {
    setPaying(true);
    setError("");
    try {
      const { payment } = await payForOrder(id);
      goToPayment(payment, navigate);
      if (payment?.mode !== "stripe") setPaying(false);
    } catch (err) {
      setError(err.message);
      setPaying(false);
    }
  }

  const address = order?.shippingAddress || {};

  return (
    <div>
      <Seo title="Order Details" description="Details of your Eagle Store order." noindex />
      <PageHero image="/account-header.jpg" kicker="ORDERS" title="Order Details" />

      <div className="user-container orders-layout">
        <SideMenu />

        <div className="user-second-container">
          <div className="user-second-header">
            <p>{order ? `Order #${order.orderNumber}` : "Order"}</p>
          </div>
          <hr />

          <div className="order-detail">
            <Link to="/orders" className="order-back">← All orders</Link>

            {!order && !error && (
              <div className="order-detail-skeleton" aria-busy="true" aria-label="Loading order">
                <div className="order-detail-head" aria-hidden="true">
                  <div className="skeleton-stack">
                    <span className="skeleton skeleton-line" style={{ width: 90, height: 26, borderRadius: 999 }} />
                    <span className="skeleton skeleton-line" style={{ width: 160 }} />
                  </div>
                </div>
                <div className="order-detail-box order-track-box" aria-hidden="true">
                  <span className="skeleton skeleton-line" style={{ width: 140, height: 18, marginBottom: 20 }} />
                  <TrackerSkeleton />
                </div>
                <div className="order-detail-grid" aria-hidden="true">
                  <div className="order-detail-box">
                    <span className="skeleton skeleton-line" style={{ width: 60, height: 16, marginBottom: 12 }} />
                    <ItemsSkeleton />
                  </div>
                  <div className="skeleton-stack" style={{ gap: 16 }}>
                    <div className="order-detail-box skeleton-stack">
                      <span className="skeleton skeleton-line" style={{ width: 96, height: 16 }} />
                      <span className="skeleton skeleton-line" style={{ width: "60%" }} />
                      <span className="skeleton skeleton-line" style={{ width: "80%" }} />
                      <span className="skeleton skeleton-line" style={{ width: "50%" }} />
                    </div>
                    <div className="order-detail-box skeleton-stack">
                      <span className="skeleton skeleton-line" style={{ width: 80, height: 16 }} />
                      <span className="skeleton skeleton-line" style={{ width: "55%" }} />
                    </div>
                  </div>
                </div>
              </div>
            )}
            {!order && error && (
              <OrderErrorState message={error} onRetry={retry} backLabel="All orders" />
            )}
            {order && error && <p className="order-error" role="alert">{error}</p>}

            {order && (
              <div className="es-fade-up">
                <div className="order-detail-head">
                  <div>
                    <OrderStatus status={order.status} />
                    <p className="order-muted" style={{ marginTop: 8 }}>Placed on {formatDate(order.createdAt)}</p>
                  </div>
                  {order.status === "pending" && (
                    <button type="button" className="order-btn" onClick={handlePay} disabled={paying}>
                      {paying ? <span className="es-btn-loading"><Spinner /> Opening payment…</span> : "Pay now"}
                    </button>
                  )}
                </div>

                <section className="order-detail-box order-track-box" aria-labelledby="order-track-title">
                  <h3 id="order-track-title">Track your order</h3>
                  <OrderTracker order={order} />
                  {order.status === "cancelled" && (
                    <p className="order-track-note">
                      This order was cancelled{order.paidAt ? "." : " before payment, so you weren't charged."}
                    </p>
                  )}
                </section>

                <div className="order-detail-grid">
                  <div className="order-detail-box">
                    <h3>Items</h3>
                    <OrderItems order={order} />
                  </div>
                  <div>
                    <div className="order-detail-box">
                      <h3>Shipping to</h3>
                      <p>{address.name}</p>
                      <p>{address.address}</p>
                      <p className="order-muted">{address.email}</p>
                      <p className="order-muted">{address.phone}</p>
                    </div>
                    <div className="order-detail-box" style={{ marginTop: 16 }}>
                      <h3>Payment</h3>
                      {order.paidAt ? (
                        <>
                          <p>Paid on {formatDate(order.paidAt)}</p>
                          <p className="order-muted">{PAID_WITH[order.paymentProvider] || "Card"}</p>
                        </>
                      ) : (
                        <p className="order-muted">
                          {order.status === "cancelled" ? "Not paid (order cancelled)" : "Not paid yet"}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <HomeDivider2 />
      <Footer />
    </div>
  );
}

export default OrderDetail;
