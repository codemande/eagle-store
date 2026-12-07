import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Cart from "./Cart";
import CartProvider from "../context/CartProvider";
import AuthContext from "../context/AuthContext";
import WishlistContext from "../context/WishlistContext";

vi.mock("../components/orders/PageHero", () => ({ default: () => <div data-testid="hero" /> }));
vi.mock("../components/home/HomeDivider2", () => ({ default: () => null }));
vi.mock("../components/Footer", () => ({ default: () => null }));
vi.mock("../seo/Seo", () => ({ default: () => null }));

const showNotice = vi.fn();

const fern = { _id: "p1", name: "Boston Fern", slug: "boston-fern", category: "indoor", price: 19.99, image: "/fern.jpg", qty: 2 };
const rose = { _id: "p2", name: "Desert Rose", slug: "desert-rose", price: 25, image: "/rose.jpg", qty: 1, trackStock: true, stock: 2 };

function renderCart(items = [], wishlistIds = []) {
  localStorage.setItem("cart", JSON.stringify(items));
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={{ showNotice }}>
        <WishlistContext.Provider value={{ ids: wishlistIds }}>
          <CartProvider>
            <Cart />
          </CartProvider>
        </WishlistContext.Provider>
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

const summary = () => within(screen.getByRole("complementary", { name: "Order summary" }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Cart page", () => {
  it("shows an empty state with a link to the shop", () => {
    renderCart([], ["w1", "w2"]);
    expect(screen.getByRole("heading", { name: "Your cart is empty" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse the shop" })).toHaveAttribute("href", "/shop");
    expect(screen.getByRole("link", { name: "View wishlist (2)" })).toHaveAttribute("href", "/wishlist");
    expect(screen.queryByRole("link", { name: "Proceed to checkout" })).not.toBeInTheDocument();
  });

  it("lists items with unit price, line total and links to the product", () => {
    renderCart([fern, rose]);
    expect(screen.getByRole("heading", { name: /Your cart\s*3 items/ })).toBeInTheDocument();

    const rows = screen.getAllByRole("listitem").filter((li) => li.classList.contains("cart-row"));
    expect(rows).toHaveLength(2);
    const first = within(rows[0]);
    expect(first.getByRole("link", { name: "Boston Fern" })).toHaveAttribute("href", "/product/boston-fern");
    expect(first.getByText("Indoor")).toBeInTheDocument();
    expect(first.getByText("$19.99", { exact: false })).toBeInTheDocument();
    expect(first.getByText("$39.98", { exact: false })).toBeInTheDocument();
  });

  it("shows subtotal, free shipping and total in the summary", () => {
    renderCart([fern, rose]);
    expect(summary().getByText("$64.98", { selector: ".cart-summary-total dd" })).toBeInTheDocument();
    expect(summary().getByText("Free")).toBeInTheDocument();
    expect(summary().getByText("(3 items)")).toBeInTheDocument();
    expect(summary().getByRole("link", { name: "Proceed to checkout" })).toHaveAttribute("href", "/checkout");
    expect(summary().getByRole("link", { name: "Continue shopping" })).toHaveAttribute("href", "/shop");
  });

  it("changes quantity with the stepper and keeps it between 1 and the stock", async () => {
    const user = userEvent.setup();
    renderCart([fern, rose]);

    const fernQty = screen.getByRole("group", { name: "Quantity of Boston Fern" });
    await user.click(within(fernQty).getByRole("button", { name: "Decrease quantity of Boston Fern" }));
    expect(within(fernQty).getByText("1")).toBeInTheDocument();
    expect(within(fernQty).getByRole("button", { name: "Decrease quantity of Boston Fern" })).toBeDisabled();

    // Desert Rose tracks stock (2 left), so + stops at 2.
    const roseInc = screen.getByRole("button", { name: "Increase quantity of Desert Rose" });
    await user.click(roseInc);
    expect(roseInc).toBeDisabled();
    expect(screen.getByText("Only 2 left")).toBeInTheDocument();

    expect(summary().getByText("$69.99", { selector: ".cart-summary-total dd" })).toBeInTheDocument();
    const saved = JSON.parse(localStorage.getItem("cart"));
    expect(saved.map(({ _id, qty }) => ({ _id, qty }))).toEqual([
      { _id: "p1", qty: 1 },
      { _id: "p2", qty: 2 },
    ]);
  });

  it("removes an item, moves focus to the heading and offers undo", async () => {
    const user = userEvent.setup();
    renderCart([fern, rose]);

    await user.click(screen.getByRole("button", { name: "Remove Boston Fern from cart" }));

    expect(screen.queryByRole("link", { name: "Boston Fern" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Your cart\s*1 item/ })).toHaveFocus();
    expect(showNotice).toHaveBeenCalledWith(
      "Boston Fern",
      expect.objectContaining({ type: "info", title: "Removed from your cart" })
    );

    // Undo puts the item back with its quantity.
    const { action } = showNotice.mock.calls[0][1];
    expect(action.label).toBe("Undo");
    action.onClick();
    expect(await screen.findByRole("link", { name: "Boston Fern" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Your cart\s*3 items/ })).toBeInTheDocument();
  });

  it("shows the empty state after the last item is removed", async () => {
    const user = userEvent.setup();
    renderCart([rose]);
    await user.click(screen.getByRole("button", { name: "Remove Desert Rose from cart" }));
    expect(screen.getByRole("heading", { name: "Your cart is empty" })).toHaveFocus();
  });
});
