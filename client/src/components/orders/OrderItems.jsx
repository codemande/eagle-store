import { formatMoney } from "./orderFormat";
import "./Orders.css";

// Line items + totals of one order, as saved on the server.
function OrderItems({ order }) {
  return (
    <div className="order-items">
      {order.items.map((item) => (
        <div className="order-items-row" key={item._id}>
          <span>{item.productName} <span className="order-muted">× {item.quantity}</span></span>
          <span>{formatMoney(item.lineTotal)}</span>
        </div>
      ))}
      <hr />
      <div className="order-items-row order-muted">
        <span>Subtotal</span>
        <span>{formatMoney(order.subtotal)}</span>
      </div>
      <div className="order-items-row order-muted">
        <span>Shipping</span>
        <span>{order.shippingFee > 0 ? formatMoney(order.shippingFee) : "Free"}</span>
      </div>
      <div className="order-items-row order-items-total">
        <span>Total</span>
        <span>{formatMoney(order.total)}</span>
      </div>
    </div>
  );
}

export default OrderItems;
