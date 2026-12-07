import { useContext, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import useCart from "../../context/useCart";
import AuthContext from "../../context/AuthContext";
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
import { cancelUnpaidOrder, createOrder, getPaymentConfig, goToPayment } from "../../services/orderService";
import TestCardHint from "../orders/TestCardHint";
import { formatMoney } from "../orders/orderFormat";
import "./styles/CheckoutForm.css"
import "../ThankYou/ThankYouDetails.css";
import Spinner from "../loading/Spinner";

const EMPTY_FORM = {
  name: "",
  email: "",
  phone: "",
  address: "",
};

// Field order matters: on submit we focus the first field that has an error
const FIELD_ORDER = ["name", "email", "phone", "address"];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_PATTERN = /^[\p{L}][\p{L}\s.'-]*$/u;
const PHONE_CHARS_PATTERN = /^\+?[\d\s()-]+$/;

// Returns an error message for one field, or "" when the value is fine
function validateField(name, rawValue) {
  const value = rawValue.trim();

  switch (name) {
    case "name":
      if (!value) return "Please enter your full name.";
      if (value.length < 2) return "Name must be at least 2 characters.";
      if (!NAME_PATTERN.test(value)) return "Name can only contain letters, spaces, apostrophes and hyphens.";
      return "";

    case "email":
      if (!value) return "Please enter your email address.";
      if (!EMAIL_PATTERN.test(value)) return "Please enter a valid email address, like name@example.com.";
      return "";

    case "phone": {
      if (!value) return "Please enter your phone number.";
      if (!PHONE_CHARS_PATTERN.test(value)) return "Phone number can only contain digits, spaces, +, - and brackets.";
      const digits = value.replace(/\D/g, "");
      if (digits.length < 7 || digits.length > 15) return "Phone number must have between 7 and 15 digits.";
      return "";
    }

    case "address":
      if (!value) return "Please enter your shipping address.";
      if (value.length < 10) return "Please enter your full shipping address (street, city and country).";
      return "";

    default:
      return "";
  }
}

function validateForm(form) {
  const errors = {};
  for (const field of FIELD_ORDER) {
    const message = validateField(field, form[field]);
    if (message) errors[field] = message;
  }
  return errors;
}

// Fills the form from the logged-in account (the shopper can still edit it).
function formFromUser(user) {
  if (!user) return EMPTY_FORM;
  return {
    ...EMPTY_FORM,
    name: user.fullname || "",
    email: user.email || "",
    phone: user.phone || "",
  };
}

function CheckoutForm() {
  const { cart } = useCart();
  const { user, loading } = useContext(AuthContext);

  const navigate = useNavigate();
  const location = useLocation();
  // Stripe sends the shopper back here with ?cancelled=<order id> if they
  // close the payment page. Their cart is untouched.
  const cancelledOrderId = new URLSearchParams(location.search).get("cancelled");

  const [form, setForm] = useState(() => formFromUser(user));
  const [paymentMode, setPaymentMode] = useState(null);
  const [errors, setErrors] = useState({});
  // A field only shows its error after the user has left it (or pressed Place Order)
  const [touched, setTouched] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // The session is restored after the first render: fill the form once it is.
  const prefilled = useRef(Boolean(user));
  useEffect(() => {
    if (user && !prefilled.current) {
      prefilled.current = true;
      setForm((prev) => ({
        name: prev.name || user.fullname || "",
        email: prev.email || user.email || "",
        phone: prev.phone || user.phone || "",
        address: prev.address,
      }));
    }
  }, [user]);

  useEffect(() => {
    getPaymentConfig().then((config) => setPaymentMode(config.mode));
  }, []);

  // Back from Stripe without paying: cancel that unpaid order once, so it
  // doesn't sit in "pending" and the shopper gets a "cancelled" email.
  const cancelSent = useRef(null);
  useEffect(() => {
    if (!cancelledOrderId || !user || cancelSent.current === cancelledOrderId) return;
    cancelSent.current = cancelledOrderId;
    cancelUnpaidOrder(cancelledOrderId);
  }, [cancelledOrderId, user]);

  const fieldRefs = {
    name: useRef(null),
    email: useRef(null),
    phone: useRef(null),
    address: useRef(null),
  };

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    // Re-check as they type once the field has been visited, so errors clear right away
    if (touched[name]) {
      setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
    }
  }

  function handleBlur(e) {
    const { name, value } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
  }

  // calculate total price
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return; // to prevent double submissions
    setSubmitError("");

    // Never place an order for an empty cart
    if (!cart || cart.length === 0) {
      setSubmitError("Your cart is empty. Add something before placing an order.");
      return;
    }

    const formErrors = validateForm(form);
    setErrors(formErrors);
    setTouched({ name: true, email: true, phone: true, address: true });

    const firstInvalid = FIELD_ORDER.find((field) => formErrors[field]);
    if (firstInvalid) {
      fieldRefs[firstInvalid].current?.focus();
      return;
    }

    setIsSubmitting(true);

    const customer = {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      address: form.address.trim(),
    };

    try {
      // The server saves the order as "pending" (with its own prices) and
      // says where to pay: Stripe's checkout page, or the demo payment page.
      // The cart is only emptied once the payment has gone through.
      const { payment } = await createOrder(cart, customer);
      goToPayment(payment, navigate);
      // Stripe: the browser is now leaving the site, so keep the button disabled.
      if (payment?.mode !== "stripe") setIsSubmitting(false);
    } catch (err) {
      if (err.status === 401) {
        setSubmitError("Your session has ended. Please log in again to place your order.");
      } else {
        setSubmitError(err.message);
      }
      setIsSubmitting(false);
    }
  }

  if (!cart || cart.length === 0) {
    return (
      <div className="thankYouDetails-container" >
        <h2>Your cart is empty <ShoppingCartIcon style={{fontSize:"35px", verticalAlign: "middle"}}/> </h2>
        <Link to="/shop" className="thankYouDetails-btn">
          Shop Now
        </Link>
      </div>
    );
  }

  // Orders belong to an account (so they show up in My Orders): log in first.
  if (!loading && !user) {
    return (
      <div className="thankYouDetails-container">
        <h2>Please log in to check out</h2>
        <p>Log in or create a free account so you can track your order under My Orders. Your cart is saved.</p>
        <Link to="/login" state={{ from: "/checkout" }} className="thankYouDetails-btn">
          Log in to continue
        </Link>
      </div>
    );
  }

  // Helper so every field gets the same error wiring
  function fieldProps(name) {
    const showError = touched[name] && errors[name];
    return {
      id: `checkout-${name}`,
      name,
      ref: fieldRefs[name],
      value: form[name],
      onChange: handleChange,
      onBlur: handleBlur,
      required: true,
      "aria-invalid": showError ? "true" : "false",
      "aria-describedby": showError ? `checkout-${name}-error` : undefined,
      className: showError ? "checkoutForm-input-error" : undefined,
    };
  }

  function fieldError(name) {
    if (!touched[name] || !errors[name]) return null;
    return (
      <p id={`checkout-${name}-error`} className="checkoutForm-error" role="alert">
        {errors[name]}
      </p>
    );
  }

  return(
    <form className="checkoutForm-container" onSubmit={handleSubmit} noValidate>
      <div className="checkoutForm-form">
        <p className="checkoutForm-form-title">Billing details</p>
        <hr />

        <label htmlFor="checkout-name">Full name</label>
        <input type="text" autoComplete="name" maxLength={100} {...fieldProps("name")} />
        {fieldError("name")}

        <label htmlFor="checkout-email">Email address</label>
        <input type="email" autoComplete="email" maxLength={254} {...fieldProps("email")} />
        {fieldError("email")}

        <label htmlFor="checkout-phone">Phone</label>
        <input type="tel" autoComplete="tel" maxLength={25} {...fieldProps("phone")} />
        {fieldError("phone")}

        <label htmlFor="checkout-address">Shipping address</label>
        <textarea autoComplete="street-address" maxLength={300} {...fieldProps("address")}></textarea>
        {fieldError("address")}
      </div>


      <div className="checkoutForm-order-summary">
        <p className="checkoutForm-summary-title">Order Summary</p>
        {cart.map((item) => {
          return(
            <div className="checkoutForm-summary-flex" key={item._id}>
              <p>{item.name} (x{item.qty})</p>
              <p>{formatMoney(item.price * item.qty)}</p>
            </div>
          )
        })}
        <div className="checkoutForm-summary-flex">
          <p>Shipping</p>
          <p>Free</p>
        </div>
        <hr />
        <div className="checkoutForm-summary-flex">
          <p className="checkoutForm-summary-total">Total</p>
          <p>{formatMoney(total)}</p>
        </div>
        <p className="checkoutForm-summary-note">Prices are checked again when you place the order.</p>
        {cancelledOrderId && !submitError && (
          <p className="checkoutForm-error checkoutForm-submit-error" role="status">
            Payment was cancelled, so nothing was charged. Your cart is still here: place the order again when you are ready.
          </p>
        )}
        {paymentMode && <TestCardHint mode={paymentMode} />}
        {submitError && (
          <p className="checkoutForm-error checkoutForm-submit-error" role="alert">{submitError}</p>
        )}
        <button type="submit" className="checkoutForm-summary-btn" disabled={isSubmitting}>
          {isSubmitting ? <span className="es-btn-loading"><Spinner /> Placing your order…</span> : paymentMode === "stripe" ? "Place Order and Pay" : "Place Order"}
        </button>
      </div>
    </form>
  )
}

export default CheckoutForm;
