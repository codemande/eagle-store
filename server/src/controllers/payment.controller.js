import { ApiError } from "../utils/api-error.js";
import { getStripe, stripeWebhookSecret } from "../utils/payments.js";
import { applyStripeSession } from "./order.controller.js";

// POST /api/v1/payments/webhook
// Stripe calls this after a payment. The request is only trusted if its
// Stripe-Signature header checks out against STRIPE_WEBHOOK_SECRET, so nobody
// can fake a "paid" message. Needs the raw request body (see app.js).
export const stripeWebhook = async (req, res, next) => {
  try {
    const stripe = await getStripe();
    const secret = stripeWebhookSecret();
    if (!stripe || !secret) {
      throw new ApiError(503, "Stripe webhooks are not set up on this server");
    }

    let event;
    try {
      event = stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"], secret);
    } catch {
      throw new ApiError(400, "Invalid Stripe signature");
    }

    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const order = await applyStripeSession(event.data.object);
        if (order) console.log(` 💳 Stripe webhook: order ${order.orderNumber} is ${order.status}`);
        break;
      }
      default:
        // Other events are not needed by this store.
        break;
    }

    // Stripe only needs a 2xx to know the event arrived.
    res.status(200).json({ received: true });
  } catch (error) {
    next(error);
  }
};
