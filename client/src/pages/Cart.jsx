import { useLayoutEffect, useRef, useState } from "react";
import CartTable from "../components/cart/CartTable";
import CartTotals from "../components/cart/CartTotals";
import CartEmpty from "../components/cart/CartEmpty";
import PageHero from "../components/orders/PageHero";
import HomeDivider2 from "../components/home/HomeDivider2";
import Footer from "../components/Footer";
import useCart from "../context/useCart";
import "./styles/Cart.css";
import "./styles/pages-section.css";
import Seo from "../seo/Seo";

function Cart() {
  const { cart } = useCart();
  const headingRef = useRef(null);
  const [focusRequest, setFocusRequest] = useState(0);

  // After a remove, the row (and its button) is gone: move focus to the heading
  // so keyboard and screen reader users keep their place.
  useLayoutEffect(() => {
    if (focusRequest) headingRef.current?.focus();
  }, [focusRequest]);

  return (
    <div className="pages-header-container">
      <Seo title="Your Cart" description="Review the plants in your Eagle Store cart before checkout." noindex />
      <PageHero image="/images/cart/cart-header2.jpg" kicker="CART" title="We’re Thrilled by your Taste" />

      <main className="cart-page">
        {cart.length === 0 ? (
          <CartEmpty headingRef={headingRef} />
        ) : (
          <div className="cart-layout">
            <CartTable headingRef={headingRef} onRemoved={() => setFocusRequest((n) => n + 1)} />
            <CartTotals />
          </div>
        )}
      </main>

      <HomeDivider2 />
      <Footer />
    </div>
  );
}

export default Cart;
