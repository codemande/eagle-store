import crypto from "crypto";
import {
  ORDER_STATUSES,
  priceCart,
  createOrder as insertOrder,
  findOrderById,
  listOrdersForUser,
  listAllOrders,
  updateOrder,
  markOrderPaid,
  deleteOrder,
} from "../models/order.models.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";
import { CURRENCY, clientBaseUrl, getStripe, paymentMode, toCents } from "../utils/payments.js";
import { STATUS_EMAIL_STATUSES, sendOrderStatusEmail } from "../utils/order-emails.js";
import { isDemoUser, maskOrder, maskOrdersFor } from "../utils/demo.js";

// Loads an order the logged-in user may see: their own, or any order for an
// admin. Anything else is "not found", so order ids can't be probed.
const loadOwnOrder = async (req) => {
  const order = await findOrderById(req.params.id);
  if (!order) throw new ApiError(404, "Order not found");
  // The read-only demo admin can open any order too (masked in getOrder).
  if (order.userId !== req.user._id && req.user.role !== "admin" && !isDemoUser(req.user)) {
    throw new ApiError(404, "Order not found");
  }
  return order;
};

// Turns a Stripe error into a safe API error. The details go to the server log.
const stripeFailure = (error) => {
  console.error(" ❌ Stripe error:", error?.type || "", error?.message || error);
  if (error?.type === "StripeAuthenticationError") {
    return new ApiError(502, "The payment service rejected the store's Stripe key. Check STRIPE_SECRET_KEY in server/.env.");
  }
  return new ApiError(502, "The payment service could not be reached. Please try again in a moment.");
};

// Starts payment for a pending order and says where to send the shopper:
//   Stripe mode: a Stripe Checkout page (hosted by Stripe, test mode)
//   Demo mode:   the site's own demo payment page
const startPayment = async (order) => {
  const stripe = await getStripe();

  if (!stripe) {
    return { mode: "demo", url: `/checkout/pay/${order._id}` };
  }

  // A retried payment replaces any earlier Stripe page for this order, so the
  // shopper can't end up paying twice.
  if (order.paymentReference) {
    try {
      await stripe.checkout.sessions.expire(order.paymentReference);
    } catch {
      // Already completed, expired or unknown: nothing to do.
    }
  }

  const base = clientBaseUrl();
  let session;
  try {
    session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: order.items.map((item) => ({
        quantity: item.quantity,
        price_data: {
          currency: CURRENCY,
          unit_amount: toCents(item.unitPrice),
          product_data: { name: item.productName },
        },
      })),
      customer_email: order.shippingAddress?.email,
      client_reference_id: order._id,
      metadata: { orderId: order._id },
      payment_intent_data: { metadata: { orderId: order._id } },
      success_url: `${base}/order/success/${order._id}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/checkout?cancelled=${order._id}`,
    });
  } catch (error) {
    throw stripeFailure(error);
  }

  await updateOrder(order._id, { paymentProvider: "stripe", paymentReference: session.id });
  return { mode: "stripe", url: session.url };
};

// Checks a Stripe Checkout Session and marks the order paid if Stripe says
// it is paid AND the amount matches. Used by the return page and the webhook.
export const applyStripeSession = async (session) => {
  const orderId = session?.metadata?.orderId || session?.client_reference_id;
  if (!orderId) return null;

  const order = await findOrderById(orderId);
  if (!order) return null;
  if (order.status !== "pending") return order;

  if (session.payment_status !== "paid") return order;

  if (session.amount_total !== toCents(order.total) || session.currency !== order.currency) {
    console.error(
      ` ❌ Stripe session ${session.id} paid ${session.amount_total} ${session.currency}, ` +
      `but order ${order._id} totals ${toCents(order.total)} ${order.currency}. Not marking it paid.`
    );
    return order;
  }

  return markOrderPaid(order._id, { provider: "stripe", reference: session.id });
};

// ------------------------------------------------------------------ shopper

// POST /api/v1/orders  { items: [{ productId, quantity }], customer: {...} }
const createOrder = asyncHandler(async (req, res) => {
  const { items, customer } = req.body;

  const priced = await priceCart(items);
  const order = await insertOrder({
    userId: req.user._id,
    customer: {
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      address: customer.address,
    },
    priced,
  });

  let payment;
  try {
    payment = await startPayment(order);
  } catch (error) {
    // No payment page means no order: don't leave an orphan "pending" order.
    await deleteOrder(order._id);
    throw error;
  }
  const saved = (await findOrderById(order._id)) || order;

  return res
    .status(201)
    .json(new ApiResponse(201, { order: saved, payment }, "Order created. Waiting for payment."));
});

// POST /api/v1/orders/:id/pay  (pay for a pending order again, e.g. after cancelling on Stripe)
const payForOrder = asyncHandler(async (req, res) => {
  const order = await loadOwnOrder(req);
  if (order.userId !== req.user._id) throw new ApiError(403, "Only the buyer can pay for this order");
  if (order.status !== "pending") throw new ApiError(409, `This order is already ${order.status}`);

  const payment = await startPayment(order);
  return res.status(200).json(new ApiResponse(200, { order, payment }, "Payment started"));
});

// POST /api/v1/orders/:id/confirm-payment  { sessionId }
// Called by the order success page after Stripe sends the shopper back.
// The webhook does the same job; whichever comes first marks the order paid.
const confirmPayment = asyncHandler(async (req, res) => {
  let order = await loadOwnOrder(req);

  if (order.status === "pending" && order.paymentProvider !== "demo") {
    const stripe = await getStripe();
    const sessionId = String(req.body?.sessionId || order.paymentReference || "");
    if (stripe && /^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
      let session;
      try {
        session = await stripe.checkout.sessions.retrieve(sessionId);
      } catch (error) {
        throw stripeFailure(error);
      }
      const sessionOrderId = session.metadata?.orderId || session.client_reference_id;
      if (sessionOrderId !== order._id) {
        throw new ApiError(400, "This payment does not belong to this order");
      }
      order = (await applyStripeSession(session)) || order;
    }
  }

  const message = order.status === "pending" ? "Payment not received yet" : "Payment confirmed";
  return res.status(200).json(new ApiResponse(200, order, message));
});

// POST /api/v1/orders/:id/demo-pay
// Only works when Stripe is NOT set up, so a real Stripe store can't be skipped.
const demoPay = asyncHandler(async (req, res) => {
  if (paymentMode() !== "demo") {
    throw new ApiError(400, "Demo payments are off because Stripe is set up. Please pay with Stripe.");
  }
  const order = await loadOwnOrder(req);
  if (order.userId !== req.user._id) throw new ApiError(403, "Only the buyer can pay for this order");
  if (order.status !== "pending") throw new ApiError(409, `This order is already ${order.status}`);

  const paid = await markOrderPaid(order._id, {
    provider: "demo",
    reference: `demo_${crypto.randomBytes(8).toString("hex")}`,
  });
  return res.status(200).json(new ApiResponse(200, paid, "Demo payment successful"));
});

// POST /api/v1/orders/:id/cancel
// The buyer left the Stripe page without paying (Stripe sends them back to
// /checkout?cancelled=<id>), so the unpaid order is cancelled and they get a
// "cancelled" email. Paid orders can't be cancelled here: only an admin can.
const cancelMyOrder = asyncHandler(async (req, res) => {
  const order = await loadOwnOrder(req);
  if (order.userId !== req.user._id) throw new ApiError(403, "Only the buyer can cancel this order");

  if (order.status === "cancelled") {
    console.log(` ✉️  Order ${order.orderNumber} was already cancelled: no email sent.`);
    return res.status(200).json(new ApiResponse(200, order, "Order already cancelled"));
  }
  if (order.status !== "pending") {
    throw new ApiError(409, `This order is already ${order.status}, so it can't be cancelled here`);
  }

  // Close the Stripe page so it can't be paid after we cancel. If Stripe
  // says it was paid after all, record the payment instead of cancelling.
  if (order.paymentProvider === "stripe" && order.paymentReference) {
    const stripe = await getStripe();
    if (stripe) {
      try {
        await stripe.checkout.sessions.expire(order.paymentReference);
      } catch {
        const session = await stripe.checkout.sessions.retrieve(order.paymentReference).catch(() => null);
        if (session?.payment_status === "paid") {
          const paid = (await applyStripeSession(session)) || order;
          return res.status(200).json(new ApiResponse(200, paid, "This order was paid, so it was not cancelled"));
        }
      }
    }
  }

  const cancelled = await updateOrder(order._id, { status: "cancelled" }, { onlyIfStatus: "pending" });
  if (!cancelled) {
    const current = await findOrderById(order._id);
    console.log(` ✉️  Order ${order.orderNumber} changed to ${current?.status} meanwhile: not cancelled, no email sent.`);
    return res.status(200).json(new ApiResponse(200, current, `Order is ${current?.status}`));
  }

  console.log(` ✉️  Order ${cancelled.orderNumber} cancelled by the buyer (left the payment page): sending the cancelled email.`);
  void sendOrderStatusEmail(cancelled);
  return res.status(200).json(new ApiResponse(200, cancelled, "Order cancelled"));
});

// GET /api/v1/orders  (my orders, newest first)
const getMyOrders = asyncHandler(async (req, res) => {
  const orders = await listOrdersForUser(req.user._id);
  return res.status(200).json(new ApiResponse(200, orders, "Orders fetched successfully"));
});

// GET /api/v1/orders/:id
const getOrder = asyncHandler(async (req, res) => {
  const order = await loadOwnOrder(req);
  const safe = isDemoUser(req.user) ? maskOrder(order) : order;
  return res.status(200).json(new ApiResponse(200, safe, "Order fetched successfully"));
});

// -------------------------------------------------------------------- admin

// GET /api/v1/orders/admin/all?status=paid
const getAllOrders = asyncHandler(async (req, res) => {
  const raw = Array.isArray(req.query.status) ? req.query.status[0] : req.query.status;
  if (raw && !ORDER_STATUSES.includes(raw)) {
    throw new ApiError(400, `Status must be one of: ${ORDER_STATUSES.join(", ")}`);
  }
  const orders = await listAllOrders({ status: raw || undefined });
  // The shared demo admin sees masked names, emails and addresses.
  return res.status(200).json(new ApiResponse(200, maskOrdersFor(req.user, orders), "Orders fetched successfully"));
});

// PATCH /api/v1/orders/:id/status  { status }
// Marking an order shipped, delivered or cancelled also emails the buyer (in
// the background; an email problem never fails the update). The email only
// goes out when this save really changed the status: saving the same status
// again, or two admins saving at the same moment, sends nothing extra.
const updateOrderStatus = asyncHandler(async (req, res) => {
  const before = await findOrderById(req.params.id);
  if (!before) throw new ApiError(404, "Order not found");
  const next = req.body.status;

  let order = null;
  let changed = false;
  if (before.status !== next) {
    // Only applies if nobody changed the status since we read it.
    order = await updateOrder(req.params.id, { status: next }, { onlyIfStatus: before.status });
    changed = Boolean(order);
  }
  if (!order) order = await updateOrder(req.params.id, { status: next });
  if (!order) throw new ApiError(404, "Order not found");

  if (!changed) {
    console.log(` ✉️  Order ${order.orderNumber} was already ${order.status}: no status email sent.`);
  } else if (STATUS_EMAIL_STATUSES.includes(order.status)) {
    console.log(` ✉️  Order ${order.orderNumber} changed ${before.status} -> ${order.status}: sending the status email.`);
    void sendOrderStatusEmail(order);
  } else {
    console.log(` ✉️  Order ${order.orderNumber} changed ${before.status} -> ${order.status}: this status has no email.`);
  }
  return res.status(200).json(new ApiResponse(200, order, `Order marked ${order.status}`));
});

// GET /api/v1/payments/config  (public: tells the checkout page which payment step to expect)
const getPaymentConfig = (req, res) => {
  const mode = paymentMode();
  return res.status(200).json(
    new ApiResponse(200, {
      mode,
      currency: CURRENCY,
      testCard: mode === "stripe" ? "4242 4242 4242 4242" : null,
    }, "Payment settings")
  );
};

export {
  createOrder,
  payForOrder,
  confirmPayment,
  demoPay,
  cancelMyOrder,
  getMyOrders,
  getOrder,
  getAllOrders,
  updateOrderStatus,
  getPaymentConfig,
};
