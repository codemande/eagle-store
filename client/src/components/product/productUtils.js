// Small helpers shared by product cards, the product page and the wishlist.

// Stock labels only make sense when the shop tracks stock for that plant
// (admins switch "Track stock" on per product). Untracked plants never show
// a label and can always be added to the cart.
export const LOW_STOCK_AT = 5;

export function stockStatus(product) {
  if (!product?.trackStock) return { kind: "untracked", label: "", max: 99 };
  const stock = Math.max(0, Number(product.stock) || 0);
  if (stock === 0) return { kind: "out", label: "Out of stock", max: 0 };
  if (stock <= LOW_STOCK_AT) return { kind: "low", label: `Only ${stock} left`, max: Math.min(stock, 99) };
  return { kind: "in", label: "In stock", max: Math.min(stock, 99) };
}

export const formatPrice = (value) =>
  `$${Number(value || 0).toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(Number(value)) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;

export const categoryLabel = (category) =>
  category ? category.charAt(0).toUpperCase() + category.slice(1) : "";
