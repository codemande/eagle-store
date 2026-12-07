import apiClient from "./apiClient";

const ORDERS = "/api/v1/orders";

// Pulls the server's message out of a failed request, so pages can show it.
const fail = (error, fallback) => {
  const message = error.response?.data?.message || fallback;
  const err = new Error(message);
  err.status = error.response?.status;
  throw err;
};

// Which payment step to expect: { mode: "stripe" | "demo", testCard }
export const getPaymentConfig = async () => {
  try {
    const res = await apiClient.get("/api/v1/payments/config");
    return res.data.data;
  } catch {
    return { mode: "demo", testCard: null };
  }
};

// Sends only product ids and quantities; the server works out the prices.
// Returns { order, payment: { mode, url } }.
export const createOrder = async (cart, customer) => {
  try {
    const items = cart.map((item) => ({ productId: item._id, quantity: item.qty }));
    const res = await apiClient.post(ORDERS, { items, customer });
    return res.data.data;
  } catch (error) {
    return fail(error, "We could not place your order. Please try again.");
  }
};

export const getMyOrders = async () => {
  try {
    const res = await apiClient.get(ORDERS);
    return res.data.data;
  } catch (error) {
    return fail(error, "We could not load your orders.");
  }
};

export const getOrder = async (id) => {
  try {
    const res = await apiClient.get(`${ORDERS}/${id}`);
    return res.data.data;
  } catch (error) {
    return fail(error, "We could not load this order.");
  }
};

// Starts payment again for a pending order. Returns { order, payment }.
export const payForOrder = async (id) => {
  try {
    const res = await apiClient.post(`${ORDERS}/${id}/pay`, {});
    return res.data.data;
  } catch (error) {
    return fail(error, "We could not start the payment. Please try again.");
  }
};

// After Stripe sends the shopper back: asks the server to check the payment.
export const confirmPayment = async (id, sessionId) => {
  try {
    const res = await apiClient.post(`${ORDERS}/${id}/confirm-payment`, { sessionId });
    return res.data.data;
  } catch (error) {
    return fail(error, "We could not check your payment.");
  }
};

// The shopper left the payment page without paying: cancels that unpaid
// order (the server emails a "cancelled" note). Never throws: the checkout
// page works the same either way.
export const cancelUnpaidOrder = async (id) => {
  try {
    const res = await apiClient.post(`${ORDERS}/${id}/cancel`, {});
    return res.data.data;
  } catch {
    return null;
  }
};

// Demo mode only (no Stripe keys on the server).
export const demoPay = async (id) => {
  try {
    const res = await apiClient.post(`${ORDERS}/${id}/demo-pay`, {});
    return res.data.data;
  } catch (error) {
    return fail(error, "The demo payment did not go through. Please try again.");
  }
};

// Sends the browser to the payment step the server chose.
export const goToPayment = (payment, navigate) => {
  if (payment?.mode === "stripe" && payment.url) {
    window.location.assign(payment.url); // Stripe's hosted checkout page
  } else if (payment?.url) {
    navigate(payment.url);
  }
};
