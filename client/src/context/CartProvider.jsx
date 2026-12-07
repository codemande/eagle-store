import { useState, useEffect } from "react";
import CartContext from "./CartContext";

// Older saved carts may only have `id` or `_id`.
function getItemId(item) {
  const id = item?._id ?? item?.id;
  return id === undefined || id === null ? null : String(id);
}

// Sanitise the stored cart: drop broken entries, merge duplicates, coerce price/qty.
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
    // Corrupt JSON: start with an empty cart.
    return [];
  }
}

function CartProvider({ children }) {
  const [cart, setCart] = useState(loadCart);

  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(cart));
  }, [cart]);

  function addToCart(product, qty = 1) {
    const _id = getItemId(product);
    if (!_id) return;
    const amount = Math.max(1, Math.floor(Number(qty) || 1));

    setCart((prev) => {
      const existing = prev.find((item) => item._id === _id);
      if (existing) {
        return prev.map((item) =>
          item._id === _id ? { ...item, qty: item.qty + amount } : item
        );
      }

      return [...prev, { ...product, _id, price: Number(product.price), qty: amount }];
    });
  }

  function removeFromCart(id) {
    const _id = String(id);
    setCart((prev) => prev.filter((item) => item._id !== _id));
  }

  // A quantity of 0 or less removes the item.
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
