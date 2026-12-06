import { useContext } from "react";
import { Link } from "react-router-dom";
import { ShoppingBag } from "lucide-react";
import useCart from "../../context/useCart";
import AuthContext from "../../context/AuthContext";
import StarRating from "./StarRating";
import StockBadge from "./StockBadge";
import WishlistButton from "./WishlistButton";
import { stockStatus, formatPrice, categoryLabel } from "./productUtils";
import "./Product.css";

// One plant in a grid: photo, stock label, wishlist heart, quick add to cart,
// name, rating and price. Used on the shop, home and wishlist pages.
function ProductCard({ product }) {
  const { cart, addToCart } = useCart();
  const { showNotice } = useContext(AuthContext);
  const status = stockStatus(product);
  const href = `/product/${product.slug}`;
  const soldOut = status.kind === "out";

  function handleAdd() {
    const inCart = cart.find((item) => item._id === product._id)?.qty || 0;
    if (inCart + 1 > status.max) {
      showNotice?.(
        soldOut
          ? `${product.name} is out of stock`
          : `Only ${status.max} ${product.name} available, and they're all in your cart`
      );
      return;
    }
    addToCart(product, 1);
    showNotice?.(`${product.name} was added to your cart`);
  }

  return (
    <article className={`pcard${soldOut ? " is-sold-out" : ""}`}>
      <div className="pcard-media">
        <Link to={href} className="pcard-image-link" tabIndex={-1} aria-hidden="true">
          <img className="pcard-image" src={product.image} alt="" loading="lazy" decoding="async" />
        </Link>
        <StockBadge product={product} className="pcard-stock" />
        <WishlistButton product={product} className="pcard-wish" />
        <button
          type="button"
          className="pcard-add"
          onClick={handleAdd}
          disabled={soldOut}
          aria-label={soldOut ? `${product.name} is out of stock` : `Add ${product.name} to cart`}
        >
          <ShoppingBag size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{soldOut ? "Out of stock" : "Add to cart"}</span>
        </button>
      </div>

      <div className="pcard-body">
        {product.category && <p className="pcard-category">{categoryLabel(product.category)}</p>}
        <h3 className="pcard-name">
          <Link to={href}>{product.name}</Link>
        </h3>
        <StarRating value={product.rating?.average} count={product.rating?.count ?? 0} size={14} />
        <p className="pcard-price">{formatPrice(product.price)}</p>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="pcard pcard--skeleton" aria-hidden="true">
      <div className="pcard-media skeleton" />
      <div className="pcard-body">
        <span className="skeleton skeleton-line" style={{ width: "30%" }} />
        <span className="skeleton skeleton-line" style={{ width: "70%", height: 18 }} />
        <span className="skeleton skeleton-line" style={{ width: "45%" }} />
        <span className="skeleton skeleton-line" style={{ width: "25%" }} />
      </div>
    </div>
  );
}

// Grid wrapper so every page lays cards out the same way.
export function ProductGrid({ children, className = "", ...rest }) {
  return (
    <div className={`pgrid ${className}`} {...rest}>
      {children}
    </div>
  );
}

export default ProductCard;
