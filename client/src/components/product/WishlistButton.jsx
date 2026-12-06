import { Heart } from "lucide-react";
import useWishlist from "../../context/useWishlist";

// Heart toggle. aria-pressed tells screen readers whether it's saved.
function WishlistButton({ product, className = "", size = 20, withLabel = false }) {
  const { has, toggle } = useWishlist();
  const saved = has(product._id);
  const label = saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`;

  return (
    <button
      type="button"
      className={`wish-btn${saved ? " is-saved" : ""}${withLabel ? " wish-btn--label" : ""} ${className}`}
      aria-pressed={saved}
      aria-label={withLabel ? undefined : label}
      title={label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(product);
      }}
    >
      <Heart size={size} strokeWidth={1.75} aria-hidden="true" />
      {withLabel && <span>{saved ? "Saved to wishlist" : "Save to wishlist"}</span>}
    </button>
  );
}

export default WishlistButton;
