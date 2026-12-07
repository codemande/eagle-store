import apiClient from "./apiClient";

const ORDERS = "/api/v1/orders";

const fail = (error, fallback) => {
  const message = error.response?.data?.message || fallback;
  const err = new Error(message);
  err.status = error.response?.status;
  throw err;
};

// { mode: "stripe" | "demo", testCard }
export const getPaymentConfig = async () => {
  try {
    const res = await apiClient.get("/api/v1/payments/config");
    return res.data.data;
  } catch {
    return { mode: "demo", testCard: null };
  }
};

// Only ids and quantities are sent; the server prices the order.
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

// Restart payment for a pending order.
export const payForOrder = async (id) => {
  try {
    const res = await apiClient.post(`${ORDERS}/${id}/pay`, {});
    return res.data.data;
  } catch (error) {
    return fail(error, "We could not start the payment. Please try again.");
  }
};

// Ask the server to verify the Stripe session after redirect.
export const confirmPayment = async (id, sessionId) => {
  try {
    const res = await apiClient.post(`${ORDERS}/${id}/confirm-payment`, { sessionId });
    return res.data.data;
  } catch (error) {
    return fail(error, "We could not check your payment.");
  }
};

// Cancels an abandoned unpaid order. Never throws.
export const cancelUnpaidOrder = async (id) => {
  try {
    const res = await apiClient.post(`${ORDERS}/${id}/cancel`, {});
    return res.data.data;
  } catch {
    return null;
  }
};

// Demo mode only (Stripe not configured).
export const demoPay = async (id) => {
  try {
    const res = await apiClient.post(`${ORDERS}/${id}/demo-pay`, {});
    return res.data.data;
  } catch (error) {
    return fail(error, "The demo payment did not go through. Please try again.");
  }
};

export const goToPayment = (payment, navigate) => {
  if (payment?.mode === "stripe" && payment.url) {
    window.location.assign(payment.url);
  } else if (payment?.url) {
    navigate(payment.url);
  }
};
