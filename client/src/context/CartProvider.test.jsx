import { describe, it, expect } from "vitest";
import { render, screen, act } from "@testing-library/react";
import CartProvider from "./CartProvider";
import useCart from "./useCart";

let api;
function Probe() {
  api = useCart();
  return <p data-testid="cart">{JSON.stringify(api.cart.map(({ _id, qty, price }) => ({ _id, qty, price })))}</p>;
}

const renderCart = () => {
  render(
    <CartProvider>
      <Probe />
    </CartProvider>
  );
  return () => JSON.parse(screen.getByTestId("cart").textContent);
};

const fern = { _id: "p1", name: "Boston Fern", price: 19.99 };
const cactus = { _id: "p2", name: "Barrel Cactus", price: "12.5" };

describe("CartProvider", () => {
  it("adds items, merges repeats and saves to localStorage", () => {
    const cart = renderCart();
    act(() => api.addToCart(fern));
    act(() => api.addToCart(fern, 2));
    act(() => api.addToCart(cactus));

    expect(cart()).toEqual([
      { _id: "p1", qty: 3, price: 19.99 },
      { _id: "p2", qty: 1, price: 12.5 },
    ]);
    expect(JSON.parse(localStorage.getItem("cart"))).toHaveLength(2);
  });

  it("updates and removes items; a quantity of 0 removes the item", () => {
    const cart = renderCart();
    act(() => api.addToCart(fern));
    act(() => api.addToCart(cactus));
    act(() => api.updateQty("p1", 5));
    expect(cart()[0].qty).toBe(5);

    act(() => api.updateQty("p1", 0));
    expect(cart().map((i) => i._id)).toEqual(["p2"]);

    act(() => api.removeFromCart("p2"));
    expect(cart()).toEqual([]);
  });

  it("clearCart empties the cart and the saved copy", () => {
    const cart = renderCart();
    act(() => api.addToCart(fern));
    act(() => api.clearCart());
    expect(cart()).toEqual([]);
    expect(localStorage.getItem("cart")).toBe("[]");
  });

  it("repairs carts saved by older versions of the site", () => {
    localStorage.setItem(
      "cart",
      JSON.stringify([
        { id: 7, name: "Old style id", price: "10", qty: "2" },
        { _id: "p1", price: 19.99, qty: 1 },
        { _id: "p1", price: 19.99, qty: 2 },
        { _id: "p3", price: "not a number" },
        { name: "no id at all", price: 5 },
        { _id: "p4", price: 4, qty: -3 },
      ])
    );
    const cart = renderCart();
    expect(cart()).toEqual([
      { _id: "7", qty: 2, price: 10 },
      { _id: "p1", qty: 3, price: 19.99 },
      { _id: "p4", qty: 1, price: 4 },
    ]);
  });

  it("starts empty when the saved cart is not valid JSON", () => {
    localStorage.setItem("cart", "{oops");
    const cart = renderCart();
    expect(cart()).toEqual([]);
  });
});
