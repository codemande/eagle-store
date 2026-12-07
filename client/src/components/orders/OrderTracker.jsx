import { Check, CircleX, Clock, CreditCard, House, ReceiptText, Truck } from "lucide-react";
import { formatDate } from "./orderFormat";
import { trackerSteps, trackerSummary } from "./orderTracking";
import "./OrderTracker.css";

const ICONS = {
  placed: ReceiptText,
  paid: CreditCard,
  shipped: Truck,
  delivered: House,
  cancelled: CircleX,
};

// Read out by screen readers after each step's name.
const STATE_TEXT = {
  done: "completed",
  current: "current step",
  upcoming: "not reached yet",
  waiting: "current step, waiting for payment",
  cancelled: "current step",
};

const NOTES = {
  waiting: "Pay from this page to confirm your order",
  upcoming: "Not yet",
};

// Placed -> Paid -> Shipped -> Delivered, with the date of each step where known.
// `compact` is the small version used in the My Orders list.
function OrderTracker({ order, compact = false }) {
  const { steps, currentIndex } = trackerSteps(order);
  if (steps.length === 0) return null;

  if (compact) {
    const summary = trackerSummary(order);
    const current = steps[currentIndex];
    return (
      <div className={`otrack-compact otrack-compact--${current.state}`}>
        <p className="otrack-compact-label">
          {summary.label}
          {summary.date && <span className="otrack-compact-date"> · {formatDate(summary.date)}</span>}
        </p>
        <ol className="otrack-dots" aria-hidden="true">
          {steps.map((step) => (
            <li key={step.key} className={`otrack-dot otrack-dot--${step.state}`} />
          ))}
        </ol>
        <span className="visually-hidden">{summary.position}</span>
      </div>
    );
  }

  return (
    <ol className={`otrack otrack--${steps.length}`} aria-label="Order progress">
      {steps.map((step, i) => {
        const Icon = step.state === "waiting" ? Clock : ICONS[step.key];
        const isCurrent = i === currentIndex;
        const note = step.date ? formatDate(step.date) : NOTES[step.state] || "";
        return (
          <li
            key={step.key}
            className={`otrack-step otrack-step--${step.state}${isCurrent ? " is-current" : ""}`}
            aria-current={isCurrent ? "step" : undefined}
          >
            <span className="otrack-marker" aria-hidden="true">
              <Icon size={18} strokeWidth={2} />
              {(step.state === "done" || (isCurrent && step.state === "current")) && (
                <span className="otrack-check"><Check size={11} strokeWidth={3.5} /></span>
              )}
            </span>
            <span className="otrack-text">
              <span className="otrack-label">{step.label}</span>
              <span className="visually-hidden">, {STATE_TEXT[step.state]}</span>
              {note && <span className="otrack-date">{note}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default OrderTracker;
