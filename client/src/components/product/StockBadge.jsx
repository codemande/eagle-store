import { stockStatus } from "./productUtils";

// "Only 3 left" / "Out of stock" pill. Nothing for untracked or well-stocked
// plants unless showInStock is set (the product page shows "In stock").
function StockBadge({ product, showInStock = false, className = "" }) {
  const status = stockStatus(product);
  if (status.kind === "untracked") return null;
  if (status.kind === "in" && !showInStock) return null;
  return (
    <span className={`stock-badge stock-badge--${status.kind} ${className}`}>
      {status.label}
    </span>
  );
}

export default StockBadge;
