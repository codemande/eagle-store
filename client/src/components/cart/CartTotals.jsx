import { Link } from "react-router-dom";
import { ArrowRight, Lock, Truck } from "lucide-react";
import useCart from "../../context/useCart";
import { formatMoney } from "../orders/orderFormat";
import { countItems } from "./cartUtils";
import "./styles/CartTotals.css";

// Order summary card. Shipping is always free; the server re-prices at checkout.
function CartTotals() {
  const { cart } = useCart();
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const count = countItems(cart);

  return (
    <aside className="cart-summary" aria-labelledby="cart-summary-title">
      <h2 id="cart-summary-title" className="cart-summary-title">Order summary</h2>

      <dl className="cart-summary-rows">
        <div className="cart-summary-row">
          <dt>Subtotal <span className="cart-summary-muted">({count} {count === 1 ? "item" : "items"})</span></dt>
          <dd>{formatMoney(subtotal)}</dd>
        </div>
        <div className="cart-summary-row">
          <dt>Shipping</dt>
          <dd className="cart-summary-free">Free</dd>
        </div>
        <div className="cart-summary-row cart-summary-total">
          <dt>Total</dt>
          <dd>{formatMoney(subtotal)}</dd>
        </div>
      </dl>

      <p className="cart-summary-note">Prices in USD. Final prices are confirmed at checkout.</p>

      <Link to="/checkout" className="cart-btn cart-btn--primary cart-summary-checkout">
        Proceed to checkout
        <ArrowRight size={18} className="cart-btn-arrow" aria-hidden="true" />
      </Link>
      <Link to="/shop" className="cart-summary-continue">Continue shopping</Link>

      <ul className="cart-perks">
        <li><Truck size={16} aria-hidden="true" /> Free delivery on every order</li>
        <li><Lock size={16} aria-hidden="true" /> Secure checkout</li>
      </ul>
    </aside>
  );
}

export default CartTotals;
