import { CreditCard } from "lucide-react";
import "./Orders.css";

// Shown on the checkout and demo payment pages. This store is a demo:
// payments run in Stripe TEST mode (or the built-in demo step), never real money.
function TestCardHint({ mode }) {
  return (
    <div className="test-card-hint" role="note">
      <CreditCard size={20} aria-hidden="true" />
      <div>
        <p className="test-card-hint-title">Demo store: no real money is charged</p>
        <p>
          Pay with the test card <strong>4242 4242 4242 4242</strong>, any future expiry date
          (e.g. 12/34) and any 3-digit CVC.
          {mode === "demo" && " Stripe is not connected yet, so a demo payment page is used."}
        </p>
      </div>
    </div>
  );
}

export default TestCardHint;
