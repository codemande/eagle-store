import { STATUS_LABELS } from "./orderFormat";
import "./Orders.css";

function OrderStatus({ status }) {
  return (
    <span className={`order-status order-status--${status}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}

export default OrderStatus;
