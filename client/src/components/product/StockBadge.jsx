import { stockStatus } from "./productUtils";

// Renders nothing for untracked or well-stocked products unless showInStock is set.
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
