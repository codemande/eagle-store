import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import OrderTracker from "./OrderTracker";

const order = {
  status: "shipped",
  createdAt: "2026-12-01T10:00:00Z",
  paidAt: "2026-12-01T10:05:00Z",
  shippedAt: "2026-12-02T09:00:00Z",
};

describe("OrderTracker", () => {
  it("is an ordered list with the current step marked for screen readers", () => {
    render(<OrderTracker order={order} />);
    const list = screen.getByRole("list", { name: "Order progress" });
    expect(list.tagName).toBe("OL");
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(4);

    const current = items.find((li) => li.getAttribute("aria-current") === "step");
    expect(current).toHaveTextContent("Shipped");
    expect(current).toHaveTextContent("current step");
    expect(items.filter((li) => li.hasAttribute("aria-current"))).toHaveLength(1);

    // State is in the text, not only in colour.
    expect(items[0]).toHaveTextContent(/completed/);
    expect(items[3]).toHaveTextContent(/Delivered.*not reached yet/);
    expect(items[2]).toHaveTextContent(new Date(order.shippedAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }));
  });

  it("shows Awaiting payment for a pending order", () => {
    render(<OrderTracker order={{ status: "pending", createdAt: order.createdAt }} />);
    const current = screen.getAllByRole("listitem").find((li) => li.getAttribute("aria-current") === "step");
    expect(current).toHaveTextContent("Awaiting payment");
  });

  it("shows a clear cancelled step", () => {
    render(<OrderTracker order={{ status: "cancelled", createdAt: order.createdAt, cancelledAt: "2026-12-03T10:00:00Z" }} />);
    const items = screen.getAllByRole("listitem");
    expect(items.at(-1)).toHaveTextContent("Cancelled");
    expect(items.at(-1)).toHaveAttribute("aria-current", "step");
  });

  it("compact version gives the status as text and hides the dots from screen readers", () => {
    const { container } = render(<OrderTracker order={order} compact />);
    expect(screen.getByText("Shipped")).toBeInTheDocument();
    expect(screen.getByText("Step 3 of 4")).toBeInTheDocument();
    expect(container.querySelector(".otrack-dots")).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("list")).toBeNull();
  });
});
