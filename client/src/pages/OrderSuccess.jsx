import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CircleCheck, Clock } from "lucide-react";
import PageHero from "../components/orders/PageHero";
import HomeDivider2 from "../components/home/HomeDivider2";
import Footer from "../components/Footer";
import OrderItems from "../components/orders/OrderItems";
import OrderStatus from "../components/orders/OrderStatus";
import OrderTracker from "../components/orders/OrderTracker";
import { formatDate } from "../components/orders/orderFormat";
import { confirmPayment } from "../services/orderService";
import useCart from "../context/useCart";
import "../components/orders/Orders.css";
import Seo from "../seo/Seo";

// The server verifies the payment with Stripe; pending orders are re-checked
// a few times because confirmation can lag.
const RETRIES = 4;
const RETRY_MS = 2000;

function OrderSuccess() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const sessionId = params.get("session_id") || undefined;
  const { clearCart } = useCart();

  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const cleared = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let timer;

    async function check(attempt) {
      try {
        const result = await confirmPayment(id, sessionId);
        if (cancelled) return;
        setOrder(result);
        if (result.status === "pending" && attempt < RETRIES) {
          timer = setTimeout(() => check(attempt + 1), RETRY_MS);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }
    check(1);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [id, sessionId]);

  // Clear the cart only after payment is confirmed.
  useEffect(() => {
    if (order && order.status !== "pending" && order.status !== "cancelled" && !cleared.current) {
      cleared.current = true;
      clearCart();
    }
  }, [order, clearCart]);

  const paid = order && order.status !== "pending" && order.status !== "cancelled";

  return (
    <div className="pages-header-container">
      <Seo title="Order Confirmed" description="Your Eagle Store order is confirmed." noindex />
      <PageHero image="/images/thankYou/thank-you-header.jpg" kicker="ORDER" title="We're Grateful for your Order" />

      <main className="order-page">
        {!order && !error && <p>Checking your payment...</p>}
        {error && (
          <div className="order-card">
            <p className="order-error" role="alert">{error}</p>
            <Link to="/orders" className="order-btn">Go to My Orders</Link>
          </div>
        )}

        {order && (
          <div className="order-card">
            {paid ? (
              <>
                <CircleCheck size={44} className="order-success-icon" aria-hidden="true" />
                <h2>Thank you, {order.shippingAddress?.name?.split(" ")[0] || "friend"}!</h2>
                <p className="order-card-sub">
                  Your payment went through and order #{order.orderNumber} is confirmed.
                  {order.paymentProvider === "demo" && " (Demo payment: no money was charged.)"}
                </p>
              </>
            ) : (
              <>
                <Clock size={44} className="order-success-icon" aria-hidden="true" />
                <h2>We're waiting for your payment</h2>
                <p className="order-card-sub">
                  Order #{order.orderNumber} is saved, but the payment hasn't been confirmed yet.
                  If you paid, this page will update in a moment. You can also pay from My Orders.
                </p>
              </>
            )}

            <p><strong>Status:</strong> <OrderStatus status={order.status} /></p>
            <p className="order-muted" style={{ margin: "8px 0 16px" }}>Placed on {formatDate(order.createdAt)}</p>

            <div className="order-track-box order-track-box--plain">
              <OrderTracker order={order} />
            </div>

            <OrderItems order={order} />

            <div className="order-actions">
              <Link to={`/orders/${order._id}`} className="order-btn">View order</Link>
              <Link to="/shop" className="order-btn order-btn--outline">Continue shopping</Link>
            </div>
          </div>
        )}
      </main>

      <HomeDivider2 />
      <Footer />
    </div>
  );
}

export default OrderSuccess;
