import { useState, useEffect } from "react";
import CartContext from "./CartContext";

// Products from the API carry their id as `_id` (and also `id`).
// Carts saved by older versions of the site may only have one of them,
// so always read the id through this helper.
function getItemId(item) {
  const id = item?._id ?? item?.id;
  return id === undefined || id === null ? null : String(id);
}

// Turn whatever is in localStorage into a clean cart:
// every item has `_id`, a number price and a whole-number qty of at least 1.
// Broken entries are dropped and duplicates are merged.
function normalizeCart(raw) {
  if (!Array.isArray(raw)) return [];

  const cleaned = [];
  for (const item of raw) {
    const _id = getItemId(item);
    const price = Number(item?.price);
    if (!_id || !Number.isFinite(price)) continue;

    const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
    const existing = cleaned.find((i) => i._id === _id);
    if (existing) {
      existing.qty += qty;
    } else {
      cleaned.push({ ...item, _id, price, qty });
    }
  }
  return cleaned;
}

function loadCart() {
  try {
    const saved = localStorage.getItem("cart");
    return saved ? normalizeCart(JSON.parse(saved)) : [];
  } catch {
    // Saved cart is not valid JSON: start fresh instead of crashing the page
    return [];
  }
}

function CartProvider({ children }) {
  // Load cart from localStorage (or start empty)
  const [cart, setCart] = useState(loadCart);

  // Save cart to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(cart));
  }, [cart]);

  //Add or increase product in Cart
  function addToCart(product, qty = 1) {
    const _id = getItemId(product);
    if (!_id) return;
    const amount = Math.max(1, Math.floor(Number(qty) || 1));

    setCart((prev) => {
      //if product already exist in cart
      const existing = prev.find((item) => item._id === _id);
      if (existing) {
        return prev.map((item) =>
          item._id === _id ? { ...item, qty: item.qty + amount } : item
        );
      }

      //if product do not exist
      return [...prev, { ...product, _id, price: Number(product.price), qty: amount }];
    });
  }

  //Remove from cart
  function removeFromCart(id) {
    const _id = String(id);
    setCart((prev) => prev.filter((item) => item._id !== _id));
  }

  //Update quantity directly (0 or less removes the item)
  function updateQty(id, qty) {
    const _id = String(id);
    const amount = Math.floor(Number(qty));
    if (!Number.isFinite(amount) || amount <= 0) {
      removeFromCart(_id);
      return;
    }

    setCart((prev) =>
      prev.map((item) => (item._id === _id ? { ...item, qty: amount } : item))
    );
  }

  //Clear cart
  function clearCart() {
    setCart([]);
    localStorage.removeItem("cart");
  }

  return (
    <CartContext.Provider value={{ cart, addToCart, updateQty, removeFromCart, clearCart }}>
      {children}
    </CartContext.Provider>
  );
}

export default CartProvider;
