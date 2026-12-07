import { useContext } from "react";
import { Link } from "react-router-dom";
import { Minus, Plus, Trash2 } from "lucide-react";
import useCart from "../../context/useCart";
import AuthContext from "../../context/AuthContext";
import StockBadge from "../product/StockBadge";
import { categoryLabel } from "../product/productUtils";
import { countItems, maxQtyFor } from "./cartUtils";
import { formatMoney } from "../orders/orderFormat";
import "./styles/CartTable.css";

function CartRow({ item, onRemove }) {
  const { updateQty } = useCart();
  const max = maxQtyFor(item);
  const href = item.slug ? `/product/${item.slug}` : null;
  const image = <img src={item.image} alt="" width="88" height="88" loading="lazy" decoding="async" />;

  return (
    <li className="cart-row">
      {href ? (
        <Link to={href} className="cart-row-thumb" tabIndex={-1} aria-hidden="true">{image}</Link>
      ) : (
        <span className="cart-row-thumb" aria-hidden="true">{image}</span>
      )}

      <div className="cart-row-info">
        {item.category && <p className="cart-row-category">{categoryLabel(item.category)}</p>}
        <h3 className="cart-row-name">
          {href ? <Link to={href}>{item.name}</Link> : item.name}
        </h3>
        <StockBadge product={item} className="cart-row-stock" />
      </div>

      <p className="cart-row-price">
        <span className="visually-hidden">Price: </span>
        {formatMoney(item.price)}
        <span className="cart-row-each"> each</span>
      </p>

      <div className="cart-qty" role="group" aria-label={`Quantity of ${item.name}`}>
        <button
          type="button"
          className="cart-qty-btn"
          aria-label={`Decrease quantity of ${item.name}`}
          disabled={item.qty <= 1}
          onClick={() => updateQty(item._id, item.qty - 1)}
        >
          <Minus size={15} aria-hidden="true" />
        </button>
        <span className="cart-qty-value" aria-live="polite">{item.qty}</span>
        <button
          type="button"
          className="cart-qty-btn"
          aria-label={`Increase quantity of ${item.name}`}
          disabled={item.qty >= max}
          onClick={() => updateQty(item._id, Math.min(max, item.qty + 1))}
        >
          <Plus size={15} aria-hidden="true" />
        </button>
      </div>

      <p className="cart-row-total">
        <span className="visually-hidden">Total: </span>
        {formatMoney(item.price * item.qty)}
      </p>

      <button
        type="button"
        className="cart-row-remove"
        aria-label={`Remove ${item.name} from cart`}
        title="Remove"
        onClick={() => onRemove(item)}
      >
        <Trash2 size={18} aria-hidden="true" />
      </button>
    </li>
  );
}

// The cart's item list: a table-like grid on desktop, stacked cards on phones.
function CartTable({ headingRef, onRemoved }) {
  const { cart, addToCart, removeFromCart } = useCart();
  const { showNotice } = useContext(AuthContext) || {};
  const count = countItems(cart);

  function handleRemove(item) {
    removeFromCart(item._id);
    onRemoved?.();
    showNotice?.(item.name, {
      type: "info",
      title: "Removed from your cart",
      action: { label: "Undo", onClick: () => addToCart(item, item.qty) },
    });
  }

  return (
    <section className="cart-items" aria-labelledby="cart-heading">
      <div className="cart-items-head">
        <h2 id="cart-heading" ref={headingRef} tabIndex={-1}>
          Your cart
          <span className="cart-items-count">{count} {count === 1 ? "item" : "items"}</span>
        </h2>
      </div>

      <div className="cart-cols" aria-hidden="true">
        <span className="cart-cols-product">Product</span>
        <span>Price</span>
        <span>Quantity</span>
        <span className="cart-cols-total">Total</span>
        <span />
      </div>

      <ul className="cart-list">
        {cart.map((item) => (
          <CartRow key={item._id} item={item} onRemove={handleRemove} />
        ))}
      </ul>
    </section>
  );
}

export default CartTable;
