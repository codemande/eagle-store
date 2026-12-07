// Turns an order into tracker steps: Order placed -> Paid -> Shipped -> Delivered.
// Matches the status emails. A cancelled order shows the steps it reached,
// then a "Cancelled" step.

const FLOW = ["placed", "paid", "shipped", "delivered"];

// Which step the order's status has reached.
const REACHED = { pending: 0, paid: 1, shipped: 2, delivered: 3 };

const LABELS = {
  placed: "Order placed",
  paid: "Paid",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const dateOf = (order, key) =>
  ({
    placed: order.createdAt,
    paid: order.paidAt,
    shipped: order.shippedAt,
    delivered: order.deliveredAt,
    cancelled: order.cancelledAt,
  })[key] || null;

// state: "done" | "current" | "upcoming" | "waiting" (pending payment) | "cancelled"
export function trackerSteps(order) {
  if (!order) return { steps: [], currentIndex: -1, cancelled: false };

  if (order.status === "cancelled") {
    // Show how far it got: placed, plus any step with a date.
    const reached = FLOW.filter((key, i) => i === 0 || dateOf(order, key));
    const steps = reached.map((key) => ({ key, label: LABELS[key], state: "done", date: dateOf(order, key) }));
    steps.push({ key: "cancelled", label: LABELS.cancelled, state: "cancelled", date: dateOf(order, "cancelled") });
    return { steps, currentIndex: steps.length - 1, cancelled: true };
  }

  const reached = REACHED[order.status] ?? 0;
  const pending = order.status === "pending";
  const steps = FLOW.map((key, i) => {
    let state = "upcoming";
    if (i < reached) state = "done";
    else if (i === reached) state = "current";
    // Waiting for payment: the Paid step is the one in progress.
    if (pending && key === "paid") state = "waiting";
    if (pending && key === "placed") state = "done";
    return {
      key,
      label: pending && key === "paid" ? "Awaiting payment" : LABELS[key],
      state,
      date: state === "upcoming" || state === "waiting" ? null : dateOf(order, key),
    };
  });
  return { steps, currentIndex: pending ? 1 : reached, cancelled: false };
}

// Short text for the compact tracker, e.g. "Shipped" / "Step 3 of 4".
export function trackerSummary(order) {
  const { steps, currentIndex, cancelled } = trackerSteps(order);
  const current = steps[currentIndex];
  if (!current) return { label: "", position: "", date: null };
  return {
    label: current.label,
    date: current.date,
    position: cancelled ? "Cancelled" : `Step ${currentIndex + 1} of ${steps.length}`,
  };
}
