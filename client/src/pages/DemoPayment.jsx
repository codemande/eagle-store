import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Lock } from "lucide-react";
import PageHero from "../components/orders/PageHero";
import HomeDivider2 from "../components/home/HomeDivider2";
import Footer from "../components/Footer";
import OrderItems from "../components/orders/OrderItems";
import TestCardHint from "../components/orders/TestCardHint";
import { formatMoney } from "../components/orders/orderFormat";
import { demoPay, getOrder } from "../services/orderService";
import useCart from "../context/useCart";
import "../components/orders/Orders.css";
import Seo from "../seo/Seo";
import Spinner from "../components/loading/Spinner";
import { ItemsSkeleton, OrderErrorState } from "../components/orders/OrderStates";

// Used only when Stripe is not configured. Card fields are never submitted.
function DemoPayment() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { clearCart } = useCart();

  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    getOrder(id)
      .then((o) => {
        // Already paid (e.g. via Back): show the confirmation.
        if (o.status !== "pending") navigate(`/order/success/${o._id}`, { replace: true });
        else setOrder(o);
      })
      .catch((err) => setError(err.message));
  }, [id, navigate]);

  async function handlePay(e) {
    e.preventDefault();
    if (paying) return;
    setPaying(true);
    setError("");
    try {
      await demoPay(id);
      clearCart();
      navigate(`/order/success/${id}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setPaying(false);
    }
  }

  return (
    <div className="pages-header-container">
      <Seo title="Payment" description="Pay for your Eagle Store order." noindex />
      <PageHero image="/images/checkout/checkout-header.jpg" kicker="PAYMENT" title="Almost there" />

      <main className="order-band">
        {!order && !error && (
          <div className="order-card" aria-busy="true" aria-label="Loading your order">
            <span className="skeleton skeleton-line" style={{ width: 120, height: 22, borderRadius: 6, marginBottom: 14 }} />
            <span className="skeleton skeleton-line" style={{ width: "40%", height: 28, marginBottom: 10 }} />
            <span className="skeleton skeleton-line" style={{ width: 110, height: 14, marginBottom: 26 }} />
            <ItemsSkeleton />
            <span className="skeleton" style={{ display: "block", height: 96, borderRadius: 8, margin: "20px 0" }} />
            <div className="skeleton-stack">
              <span className="skeleton skeleton-line" style={{ height: 44, borderRadius: 6 }} />
              <span className="skeleton skeleton-line" style={{ height: 44, borderRadius: 6 }} />
              <span className="skeleton skeleton-line" style={{ width: 220, height: 46, borderRadius: 30, marginTop: 8 }} />
            </div>
          </div>
        )}
        {!order && error && (
          <div className="order-card">
            <OrderErrorState message={error} />
          </div>
        )}

        {order && (
          <div className="order-card es-fade-up">
            <span className="demo-pay-badge">DEMO PAYMENT</span>
            <h2>Pay {formatMoney(order.total)}</h2>
            <p className="order-card-sub">Order #{order.orderNumber}</p>

            <OrderItems order={order} />

            <form className="demo-pay-form" onSubmit={handlePay}>
              <TestCardHint mode="demo" />
              {/* Display only: never sent to the server */}
              <label htmlFor="demo-card">Card number</label>
              <input id="demo-card" defaultValue="4242 4242 4242 4242" inputMode="numeric" autoComplete="off" />
              <div className="demo-pay-row">
                <div>
                  <label htmlFor="demo-exp">Expiry</label>
                  <input id="demo-exp" defaultValue="12/34" autoComplete="off" />
                </div>
                <div>
                  <label htmlFor="demo-cvc">CVC</label>
                  <input id="demo-cvc" defaultValue="123" autoComplete="off" />
                </div>
              </div>

              {error && <p className="order-error" role="alert">{error}</p>}

              <button type="submit" className="order-btn" disabled={paying}>
                {!paying && <Lock size={16} aria-hidden="true" />}
                {paying ? <span className="es-btn-loading"><Spinner /> Processing payment…</span> : `Pay ${formatMoney(order.total)} (demo)`}
              </button>
              <Link to="/cart" className="order-back" style={{ marginTop: 16 }}>Back to cart</Link>
            </form>
          </div>
        )}
      </main>

      <HomeDivider2 />
      <Footer />
    </div>
  );
}

export default DemoPayment;
