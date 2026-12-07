import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import OrderSuccess from "./OrderSuccess";

const confirmPayment = vi.fn();
const clearCart = vi.fn();

vi.mock("../services/orderService", () => ({
  confirmPayment: (...args) => confirmPayment(...args),
}));
vi.mock("../context/useCart", () => ({ default: () => ({ clearCart }) }));
vi.mock("../components/orders/PageHero", () => ({ default: () => <div data-testid="hero" /> }));
vi.mock("../components/home/HomeDivider2", () => ({ default: () => null }));
vi.mock("../components/Footer", () => ({ default: () => null }));
vi.mock("../seo/Seo", () => ({ default: () => null }));

const order = (status) => ({
  _id: "o1",
  orderNumber: "1042",
  status,
  createdAt: "2026-12-07T10:00:00Z",
  paidAt: status === "paid" ? "2026-12-07T10:01:00Z" : null,
  paymentProvider: "demo",
  shippingAddress: { name: "Ada Obi" },
  items: [{ _id: "i1", productName: "Fern", quantity: 1, lineTotal: 20 }],
  subtotal: 20,
  shippingFee: 0,
  total: 20,
});

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/order/success/o1?session_id=cs_1"]}>
      <Routes>
        <Route path="/order/success/:id" element={<OrderSuccess />} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Order success page", () => {
  it("shows the card skeleton while the payment is checked, then the confirmation", async () => {
    let resolve;
    confirmPayment.mockReturnValue(new Promise((r) => { resolve = r; }));
    const { container } = renderPage();

    expect(screen.getByRole("heading", { name: "Confirming your payment" })).toBeInTheDocument();
    expect(container.querySelector(".order-band .order-card [aria-busy='true']")).not.toBeNull();

    resolve(order("paid"));
    expect(await screen.findByRole("heading", { name: "Thank you, Ada!" })).toBeInTheDocument();
    expect(screen.queryByText("Confirming your payment")).not.toBeInTheDocument();
    expect(confirmPayment).toHaveBeenCalledWith("o1", "cs_1");
    await waitFor(() => expect(clearCart).toHaveBeenCalledTimes(1));
  });

  it("shows an error card with a working Try again button", async () => {
    confirmPayment.mockRejectedValueOnce(new Error("Network error."));
    confirmPayment.mockResolvedValueOnce(order("paid"));
    renderPage();

    expect(await screen.findByRole("heading", { name: "We couldn't check your payment" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to My Orders" })).toHaveAttribute("href", "/orders");

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Thank you, Ada!" })).toBeInTheDocument();
    expect(confirmPayment).toHaveBeenCalledTimes(2);
  });

  it("keeps a pending order in the same card and does not clear the cart", async () => {
    confirmPayment.mockResolvedValue(order("pending"));
    renderPage();

    expect(await screen.findByRole("heading", { name: "We're waiting for your payment" })).toBeInTheDocument();
    expect(screen.getByText("Checking for your payment…")).toBeInTheDocument();
    expect(clearCart).not.toHaveBeenCalled();
  });
});
