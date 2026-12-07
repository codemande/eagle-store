import { stockStatus } from "../product/productUtils";

export const MAX_QTY = 99;

// Highest quantity the stepper allows: the stock for tracked products, otherwise 99.
export function maxQtyFor(item) {
  const status = stockStatus(item);
  if (status.kind === "untracked") return MAX_QTY;
  return Math.max(1, Math.min(MAX_QTY, status.max));
}

export const countItems = (cart) => cart.reduce((sum, item) => sum + item.qty, 0);
