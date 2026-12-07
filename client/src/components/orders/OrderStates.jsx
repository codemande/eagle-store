import { useEffect } from "react";
import { Link } from "react-router-dom";
import { CircleAlert } from "lucide-react";
import PageHero from "./PageHero";
import Spinner from "../loading/Spinner";
import { startLoading, stopLoading } from "../../services/loadingBus";
import "./Orders.css";

// Loading and error states shared by the order pages. Skeletons copy the
// layout of the loaded content so nothing jumps when the data arrives.

const line = (width, height, extra) => (
  <span className="skeleton skeleton-line" style={{ width, height, ...extra }} />
);

// Four step markers, the same size and spacing as OrderTracker.
export function TrackerSkeleton() {
  return (
    <div className="otrack-skeleton" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <div className="otrack-skeleton-step" key={i}>
          <span className="skeleton otrack-skeleton-marker" />
          <span className="otrack-skeleton-text">
            {line(56, 12)}
            {line(44, 10)}
          </span>
        </div>
      ))}
    </div>
  );
}

// Item rows, subtotal, shipping and total, like OrderItems.
export function ItemsSkeleton({ rows = 2 }) {
  return (
    <div className="order-items" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div className="order-items-row" key={i}>
          {line(i % 2 ? "38%" : "52%", 14)}
          {line(64, 14)}
        </div>
      ))}
      <hr />
      <div className="order-items-row">{line(70, 12)}{line(54, 12)}</div>
      <div className="order-items-row">{line(64, 12)}{line(38, 12)}</div>
      <div className="order-items-row">{line(52, 18)}{line(76, 18)}</div>
    </div>
  );
}

// Inside the success card while the payment is checked.
export function OrderSuccessSkeleton() {
  return (
    <div className="order-success" aria-busy="true">
      <div className="order-success-head" role="status">
        <span className="order-badge order-badge--loading" aria-hidden="true"><Spinner /></span>
        <h2>Confirming your payment</h2>
        <p className="order-card-sub">This usually takes a few seconds. Please keep this page open.</p>
      </div>

      <div className="order-success-meta" aria-hidden="true">
        {line(92, 26, { borderRadius: 999 })}
        {line(150, 14)}
      </div>

      <div className="order-track-box order-track-box--plain">
        <TrackerSkeleton />
      </div>

      <ItemsSkeleton />

      <div className="order-actions" aria-hidden="true">
        <span className="skeleton order-btn-skeleton" />
        <span className="skeleton order-btn-skeleton order-btn-skeleton--wide" />
      </div>
    </div>
  );
}

// Whole success page while the sign-in check or the page code loads, so the
// hero and card are already in place.
export function OrderSuccessLoading() {
  useEffect(() => {
    startLoading();
    return stopLoading;
  }, []);

  return (
    <div className="pages-header-container">
      <PageHero image="/images/thankYou/thank-you-header.jpg" kicker="ORDER" title="We're Grateful for your Order" />
      <main className="order-band">
        <div className="order-card">
          <OrderSuccessSkeleton />
        </div>
      </main>
    </div>
  );
}

// Error message with a retry button. Used on the order pages.
export function OrderErrorState({ title = "We couldn't load this order", message, onRetry, backTo = "/orders", backLabel = "Go to My Orders" }) {
  return (
    <div className="order-state" role="alert">
      <span className="order-badge order-badge--error" aria-hidden="true">
        <CircleAlert size={28} strokeWidth={2} />
      </span>
      <h2>{title}</h2>
      {message && <p className="order-card-sub">{message}</p>}
      <div className="order-actions">
        {onRetry && (
          <button type="button" className="order-btn" onClick={onRetry}>Try again</button>
        )}
        <Link to={backTo} className={`order-btn${onRetry ? " order-btn--outline" : ""}`}>{backLabel}</Link>
      </div>
    </div>
  );
}
