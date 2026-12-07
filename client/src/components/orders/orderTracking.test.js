import { describe, it, expect } from "vitest";
import { trackerSteps, trackerSummary } from "./orderTracking";

const base = { createdAt: "2026-12-01T10:00:00Z" };
const states = (order) => trackerSteps(order).steps.map((s) => `${s.key}:${s.state}`);

describe("trackerSteps", () => {
  it("pending: placed is done and the payment step is waiting", () => {
    const order = { ...base, status: "pending" };
    expect(states(order)).toEqual(["placed:done", "paid:waiting", "shipped:upcoming", "delivered:upcoming"]);
    const { steps, currentIndex } = trackerSteps(order);
    expect(steps[1].label).toBe("Awaiting payment");
    expect(currentIndex).toBe(1);
    expect(steps[0].date).toBe(base.createdAt);
  });

  it("shipped: dates for each reached step, delivered still to come", () => {
    const order = { ...base, status: "shipped", paidAt: "2026-12-01T10:05:00Z", shippedAt: "2026-12-02T09:00:00Z" };
    expect(states(order)).toEqual(["placed:done", "paid:done", "shipped:current", "delivered:upcoming"]);
    const { steps, currentIndex } = trackerSteps(order);
    expect(currentIndex).toBe(2);
    expect(steps[2].date).toBe("2026-12-02T09:00:00Z");
    expect(steps[3].date).toBeNull();
  });

  it("delivered without a shipped date (older orders) still marks shipped as done", () => {
    const order = { ...base, status: "delivered", paidAt: "2026-12-01T10:05:00Z", deliveredAt: "2026-12-04T15:00:00Z" };
    expect(states(order)).toEqual(["placed:done", "paid:done", "shipped:done", "delivered:current"]);
    expect(trackerSteps(order).steps[2].date).toBeNull();
  });

  it("cancelled after payment shows how far it got, then Cancelled", () => {
    const order = { ...base, status: "cancelled", paidAt: "2026-12-01T10:05:00Z", cancelledAt: "2026-12-02T08:00:00Z" };
    expect(states(order)).toEqual(["placed:done", "paid:done", "cancelled:cancelled"]);
    const { currentIndex, cancelled, steps } = trackerSteps(order);
    expect(cancelled).toBe(true);
    expect(currentIndex).toBe(2);
    expect(steps[2].date).toBe("2026-12-02T08:00:00Z");
  });

  it("cancelled before payment", () => {
    expect(states({ ...base, status: "cancelled" })).toEqual(["placed:done", "cancelled:cancelled"]);
  });

  it("handles no order", () => {
    expect(trackerSteps(null).steps).toEqual([]);
  });
});

describe("trackerSummary", () => {
  it("gives the current step and position", () => {
    expect(trackerSummary({ ...base, status: "paid", paidAt: "2026-12-01T10:05:00Z" })).toEqual({
      label: "Paid",
      date: "2026-12-01T10:05:00Z",
      position: "Step 2 of 4",
    });
    expect(trackerSummary({ ...base, status: "cancelled" }).position).toBe("Cancelled");
  });
});
