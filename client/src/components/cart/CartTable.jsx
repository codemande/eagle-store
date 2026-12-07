import { Link } from "react-router-dom";
import useCart from "../../context/useCart";
import { ShoppingCart, X } from "lucide-react";

import "./styles/CartTable.css"
import CartTotals from "./CartTotals";

function CartTable() {

  const { cart, updateQty, removeFromCart } = useCart();

  if (cart.length === 0) {
    return (
      <div className="cartTable-empty-container">
        <h2>Your Cart is Empty <ShoppingCart size={35} style={{verticalAlign: "middle"}} aria-hidden="true" /> </h2>
        <Link to="/shop" className="btn">
          Shop Now
        </Link>
      </div>
    );
  }

  return(
    <div className="cartTable-container">

      <table className="cartTable-table cartTable-desktop">
        <thead className="cartTable-head-row">
          <tr className="cartTable-head-row">
            <th>&nbsp;</th>
            <th>&nbsp;</th>
            <th>Product</th>
            <th>Price</th>
            <th>Quantity</th>
            <th>Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {cart.map((item) => {
            return(
              <tr key={item._id}>
                <td>
                  <div className="cartTable-remove">
                    <X size={18} color="#ddd" style={{cursor: "pointer"}} aria-label={`Remove ${item.name}`} onClick={() => removeFromCart(item._id)} />
                  </div>
                </td>

                <td><img src={ item.image } className="cartTable-image" alt={item.name} loading="lazy" decoding="async" /></td>
                <td className="cartTable-product-name"> {item.name}</td>
                <td>${(item.price).toLocaleString()}</td>

                <td>
                  <button className="cartTable-quantity-btn" style={{marginRight:"5px"}} onClick={() => updateQty(item._id, Math.max(1, item.qty - 1))}>
                    -
                  </button>

                  <span>{item.qty}</span>

                  <button className="cartTable-quantity-btn" style={{marginLeft:"5px"}} onClick={() => updateQty(item._id, item.qty + 1)}>
                    +
                  </button>
                </td>

                <td>${(item.price * item.qty).toLocaleString()}</td>
              </tr>
            )
          })}
        </tbody>
      </table>


      {cart.map((item) => {
        return(
          <div className="cartTable-mobile" key={item._id}>
            <div className="cartTable-mobile-left">
              <div className="cartTable-mobile-image-container">
                <img src={ item.image }  className="cartTable-image" alt={item.name} loading="lazy" decoding="async" />
              </div>
              <div className="cartTable-mobile-name-container">
                <p className="cartTable-product-name">{item.name}</p>
                <p>${(item.price * item.qty).toLocaleString()}</p>
              </div>
            </div>
            <div className="cartTable-mobile-remove-container">
              <div className="cartTable-remove">
                <X size={18} color="#ddd" style={{cursor: "pointer"}} aria-label={`Remove ${item.name}`} onClick={() => removeFromCart(item._id)} />
              </div>
              <div>
                <button className="cartTable-mobile-quantity-btn" onClick={() => updateQty(item._id, Math.max(1, item.qty - 1))}>
                  -
                </button>

                <span className="cartTable-mobile-quantity-count">
                  {item.qty}
                </span>

                <button className="cartTable-mobile-quantity-btn" onClick={() => updateQty(item._id, item.qty + 1)}>
                  +
                </button>
              </div>
            </div>
          </div>
        )
      })}

      <CartTotals/>

    </div>
  )
}

export default CartTable;