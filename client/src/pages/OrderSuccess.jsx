import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CircleCheck, Clock } from "lucide-react";
import Spinner from "../components/loading/Spinner";
import { OrderErrorState, OrderSuccessSkeleton } from "../components/orders/OrderStates";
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
  const [polling, setPolling] = useState(true);
  const [attemptKey, setAttemptKey] = useState(0);
  const cleared = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let timer;

    async function check(attempt) {
      try {
        const result = await confirmPayment(id, sessionId);
        if (cancelled) return;
        setOrder(result);
        setError("");
        if (result.status === "pending" && attempt < RETRIES) {
          timer = setTimeout(() => check(attempt + 1), RETRY_MS);
        } else {
          setPolling(false);
        }
      } catch (err) {
        if (cancelled) return;
        setError(err.message);
        setPolling(false);
      }
    }
    check(1);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [id, sessionId, attemptKey]);

  function checkAgain() {
    setError("");
    setPolling(true);
    setAttemptKey((k) => k + 1);
  }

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

      <main className="order-band">
        <div className="order-card">
          {!order && !error && <OrderSuccessSkeleton />}

          {!order && error && (
            <OrderErrorState
              title="We couldn't check your payment"
              message={`${error} If you paid, your order is safe: you can see it in My Orders.`}
              onRetry={checkAgain}
            />
          )}

          {order && (
            <div className="order-success es-fade-up">
              <div className="order-success-head">
                {paid ? (
                  <>
                    <span className="order-badge order-badge--success" aria-hidden="true">
                      <CircleCheck size={30} strokeWidth={2} />
                    </span>
                    <h2>Thank you, {order.shippingAddress?.name?.split(" ")[0] || "friend"}!</h2>
                    <p className="order-card-sub">
                      Your payment went through and order #{order.orderNumber} is confirmed.
                      {order.paymentProvider === "demo" && " (Demo payment: no money was charged.)"}
                    </p>
                  </>
                ) : (
                  <>
                    <span className="order-badge order-badge--pending" aria-hidden="true">
                      <Clock size={30} strokeWidth={2} />
                    </span>
                    <h2>We're waiting for your payment</h2>
                    <p className="order-card-sub">
                      Order #{order.orderNumber} is saved, but the payment hasn't been confirmed yet.
                      If you paid, this page will update in a moment. You can also pay from My Orders.
                    </p>
                  </>
                )}
              </div>

              {!paid && order.status === "pending" && (
                <div className="order-checking" role="status">
                  {polling ? (
                    <><Spinner /> <span>Checking for your payment…</span></>
                  ) : (
                    <>
                      <span>Still waiting. Payments can take a minute to arrive.</span>
                      <button type="button" className="order-link-btn" onClick={checkAgain}>Check again</button>
                    </>
                  )}
                </div>
              )}

              {error && <p className="order-error" role="alert">{error}</p>}

              <div className="order-success-meta">
                <OrderStatus status={order.status} />
                <span className="order-muted">Placed on {formatDate(order.createdAt)}</span>
              </div>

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
        </div>
      </main>

      <HomeDivider2 />
      <Footer />
    </div>
  );
}

export default OrderSuccess;
