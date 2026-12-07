import { useContext } from "react";
import { Link } from "react-router-dom";
import { Heart, ShoppingBag } from "lucide-react";
import WishlistContext from "../../context/WishlistContext";
import "./styles/CartTotals.css";

function CartEmpty({ headingRef }) {
  const saved = useContext(WishlistContext)?.ids?.length || 0;

  return (
    <section className="cart-empty" aria-labelledby="cart-heading">
      <span className="cart-empty-icon" aria-hidden="true">
        <ShoppingBag size={30} strokeWidth={1.5} />
      </span>
      <h2 id="cart-heading" ref={headingRef} tabIndex={-1}>Your cart is empty</h2>
      <p className="cart-empty-text">
        You haven't added any plants yet. Explore the shop to find something green for your space.
      </p>
      <div className="cart-empty-actions">
        <Link to="/shop" className="cart-btn cart-btn--primary">
          <ShoppingBag size={18} aria-hidden="true" />
          Browse the shop
        </Link>
        {saved > 0 && (
          <Link to="/wishlist" className="cart-btn cart-btn--outline">
            <Heart size={18} aria-hidden="true" />
            View wishlist ({saved})
          </Link>
        )}
      </div>
    </section>
  );
}

export default CartEmpty;
