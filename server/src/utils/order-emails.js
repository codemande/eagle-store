// Order emails: the confirmation sent when an order is paid, and the update
// sent when an admin marks it shipped or delivered. Sent through Brevo
// (utils/brevo.js). Every function here is safe to call without awaiting:
// they never throw, so an email problem can't block a payment.

import { supabase } from "../db/supabase.js";
import { isEmailEnabled, sendEmail } from "./brevo.js";
import { clientBaseUrl, isLiveKey } from "./payments.js";

const STORE_NAME = () => String(process.env.MAIL_FROM_NAME || "").trim() || "Eagle Store";
const BRAND = "#3d7217";

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const money = (amount, currency = "usd") => {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() })
      .format(Number(amount) || 0);
  } catch {
    return `${(Number(amount) || 0).toFixed(2)} ${currency.toUpperCase()}`;
  }
};

const orderUrl = (order) => `${clientBaseUrl()}/orders/${order._id}`;
const recipient = (order) => ({
  email: order.shippingAddress?.email,
  name: order.shippingAddress?.name,
});
const firstName = (order) => String(order.shippingAddress?.name || "").trim().split(/\s+/)[0] || "there";

// ------------------------------------------------------------- HTML layout

// One email-safe layout (tables and inline styles, which every mail app
// understands) shared by all order emails.
const layout = ({ preheader, heading, intro, body, buttonText, buttonUrl }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background:#f3f5f1;font-family:Arial,Helvetica,sans-serif;color:#1f2a1b;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f1;padding:24px 12px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;">
      <tr><td style="background:${BRAND};padding:20px 28px;color:#ffffff;font-size:20px;font-weight:bold;letter-spacing:.3px;">
        🌿 ${escapeHtml(STORE_NAME())}
      </td></tr>
      <tr><td style="padding:28px;">
        <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#1f2a1b;">${escapeHtml(heading)}</h1>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#3f4a3a;">${intro}</p>
        ${body}
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 8px;">
          <tr><td style="border-radius:8px;background:${BRAND};">
            <a href="${escapeHtml(buttonUrl)}" style="display:inline-block;padding:12px 24px;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;">${escapeHtml(buttonText)}</a>
          </td></tr>
        </table>
        <p style="margin:12px 0 0;font-size:12px;line-height:1.5;color:#7a8475;">
          Or copy this link: <a href="${escapeHtml(buttonUrl)}" style="color:${BRAND};">${escapeHtml(buttonUrl)}</a>
        </p>
      </td></tr>
      <tr><td style="padding:18px 28px;background:#f8faf6;font-size:12px;line-height:1.5;color:#7a8475;">
        You are getting this email because you placed an order at ${escapeHtml(STORE_NAME())}.
        This is a demo store: no real items will be shipped.
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;

const itemsTable = (order, totalLabel = "Total paid") => {
  const rows = (order.items || []).map((item) => `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #e6ebe2;font-size:14px;">${escapeHtml(item.productName)}</td>
      <td align="center" style="padding:10px 8px;border-bottom:1px solid #e6ebe2;font-size:14px;color:#3f4a3a;">${item.quantity} × ${money(item.unitPrice, order.currency)}</td>
      <td align="right" style="padding:10px 0;border-bottom:1px solid #e6ebe2;font-size:14px;">${money(item.lineTotal, order.currency)}</td>
    </tr>`).join("");

  const shipping = Number(order.shippingFee) > 0 ? money(order.shippingFee, order.currency) : "Free";

  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
    <tr>
      <th align="left" style="padding:0 0 8px;border-bottom:2px solid #e6ebe2;font-size:12px;text-transform:uppercase;color:#7a8475;">Item</th>
      <th align="center" style="padding:0 8px 8px;border-bottom:2px solid #e6ebe2;font-size:12px;text-transform:uppercase;color:#7a8475;">Qty × price</th>
      <th align="right" style="padding:0 0 8px;border-bottom:2px solid #e6ebe2;font-size:12px;text-transform:uppercase;color:#7a8475;">Total</th>
    </tr>
    ${rows}
    <tr><td colspan="2" style="padding:12px 0 4px;font-size:14px;color:#3f4a3a;">Subtotal</td>
        <td align="right" style="padding:12px 0 4px;font-size:14px;">${money(order.subtotal, order.currency)}</td></tr>
    <tr><td colspan="2" style="padding:4px 0;font-size:14px;color:#3f4a3a;">Shipping</td>
        <td align="right" style="padding:4px 0;font-size:14px;">${shipping}</td></tr>
    <tr><td colspan="2" style="padding:8px 0 0;font-size:16px;font-weight:bold;">${escapeHtml(totalLabel)}</td>
        <td align="right" style="padding:8px 0 0;font-size:16px;font-weight:bold;">${money(order.total, order.currency)}</td></tr>
  </table>`;
};

const addressBlock = (order) => {
  const a = order.shippingAddress || {};
  const lines = [a.name, a.address, a.phone, a.email].filter(Boolean).map(escapeHtml);
  return `
  <div style="margin-top:24px;padding:16px;background:#f8faf6;border-radius:8px;">
    <div style="font-size:12px;text-transform:uppercase;color:#7a8475;margin-bottom:6px;">Shipping to</div>
    <div style="font-size:14px;line-height:1.6;">${lines.join("<br>")}</div>
  </div>`;
};

const itemsText = (order) =>
  (order.items || [])
    .map((item) => `- ${item.productName}: ${item.quantity} x ${money(item.unitPrice, order.currency)} = ${money(item.lineTotal, order.currency)}`)
    .join("\n");

const addressText = (order) => {
  const a = order.shippingAddress || {};
  return [a.name, a.address, a.phone, a.email].filter(Boolean).join("\n");
};

// ---------------------------------------------------------------- templates

export const orderConfirmationEmail = (order) => {
  const subject = `Order #${order.orderNumber} confirmed – thank you!`;
  const url = orderUrl(order);
  const html = layout({
    preheader: `We received your payment of ${money(order.total, order.currency)}.`,
    heading: "Thanks for your order!",
    intro:
      `Hi ${escapeHtml(firstName(order))}, we received your payment and your order ` +
      `<strong>#${escapeHtml(order.orderNumber)}</strong> is confirmed. Here is your receipt.`,
    body: itemsTable(order) + addressBlock(order),
    buttonText: "View your order",
    buttonUrl: url,
  });
  const text = [
    `Thanks for your order, ${firstName(order)}!`,
    "",
    `Order #${order.orderNumber} is confirmed and paid.`,
    "",
    itemsText(order),
    "",
    `Subtotal: ${money(order.subtotal, order.currency)}`,
    `Shipping: ${Number(order.shippingFee) > 0 ? money(order.shippingFee, order.currency) : "Free"}`,
    `Total paid: ${money(order.total, order.currency)}`,
    "",
    "Shipping to:",
    addressText(order),
    "",
    `View your order: ${url}`,
    "",
    `${STORE_NAME()} (demo store: no real items will be shipped)`,
  ].join("\n");
  return { subject, html, text };
};

const STATUS_COPY = {
  shipped: {
    subject: (o) => `Order #${o.orderNumber} is on its way`,
    heading: "Your order is on its way 🚚",
    intro: (o) => `Hi ${escapeHtml(firstName(o))}, good news: order <strong>#${escapeHtml(o.orderNumber)}</strong> has shipped.`,
    textIntro: (o) => `Good news: order #${o.orderNumber} has shipped.`,
  },
  delivered: {
    subject: (o) => `Order #${o.orderNumber} has been delivered`,
    heading: "Your order has been delivered 🌱",
    intro: (o) => `Hi ${escapeHtml(firstName(o))}, order <strong>#${escapeHtml(o.orderNumber)}</strong> has been delivered. We hope your plants feel at home!`,
    textIntro: (o) => `Order #${o.orderNumber} has been delivered. We hope your plants feel at home!`,
  },
};

// What happens to the money when an order is cancelled. Kept honest: this is
// a demo store, so test and demo payments never took real money, and the
// store does not refund automatically.
const refundNote = (o) => {
  if (!o.paidAt) return "You were not charged for this order.";
  if (o.paymentProvider === "demo") return "This order was paid with a demo payment, so no real money was taken and there is nothing to refund.";
  if (o.paymentProvider === "stripe" && !isLiveKey()) return "This order was paid in Stripe test mode, so no real money was charged and there is nothing to refund.";
  return "If you were charged, reply to this email and we will arrange your refund.";
};

STATUS_COPY.cancelled = {
  subject: (o) => `Order #${o.orderNumber} has been cancelled`,
  heading: "Your order has been cancelled",
  intro: (o) =>
    `Hi ${escapeHtml(firstName(o))}, order <strong>#${escapeHtml(o.orderNumber)}</strong> has been cancelled. ` +
    escapeHtml(refundNote(o)),
  textIntro: (o) => `Order #${o.orderNumber} has been cancelled. ${refundNote(o)}`,
  totalLabel: "Order total",
  buttonText: "View your order",
  noAddress: true,
};

export const STATUS_EMAIL_STATUSES = Object.keys(STATUS_COPY);

export const orderStatusEmail = (order) => {
  const copy = STATUS_COPY[order.status];
  if (!copy) return null;
  const url = orderUrl(order);
  const html = layout({
    preheader: copy.textIntro(order),
    heading: copy.heading,
    intro: copy.intro(order),
    body: itemsTable(order, copy.totalLabel || "Total paid") + (copy.noAddress ? "" : addressBlock(order)),
    buttonText: copy.buttonText || "Track your order",
    buttonUrl: url,
  });
  const text = [
    `Hi ${firstName(order)},`,
    "",
    copy.textIntro(order),
    "",
    itemsText(order),
    "",
    `${copy.totalLabel || "Total"}: ${money(order.total, order.currency)}`,
    ...(copy.noAddress ? [] : ["", "Shipping to:", addressText(order)]),
    "",
    `${copy.buttonText || "Track your order"}: ${url}`,
    "",
    STORE_NAME(),
  ].join("\n");
  return { subject: copy.subject(order), html, text };
};

// ------------------------------------------------------- send-once guard

const isMissingColumn = (error) => error?.code === "42703" || error?.code === "PGRST204";
let warnedMissingColumn = false;

// Records that the confirmation is being sent, but only if nobody did it
// before (confirmation_sent_at is still empty). Returns:
//   "claimed"    this call may send
//   "already"    it was sent before: don't send again
//   "unguarded"  the column is missing or the check failed: send anyway
//                (markOrderPaid already only calls this once per order)
const claimConfirmation = async (orderId) => {
  try {
    const { data, error } = await supabase
      .from("orders")
      .update({ confirmation_sent_at: new Date().toISOString() })
      .eq("id", orderId)
      .is("confirmation_sent_at", null)
      .select("id");
    if (error) {
      if (isMissingColumn(error)) {
        if (!warnedMissingColumn) {
          warnedMissingColumn = true;
          console.warn(
            " ⚠️  orders.confirmation_sent_at is missing. Emails still go out, but run " +
            "supabase/add-order-email-column.sql in the Supabase SQL Editor for the extra send-once guard."
          );
        }
      } else {
        console.error(" ❌ Could not record the confirmation email:", error.message);
      }
      return "unguarded";
    }
    return data && data.length > 0 ? "claimed" : "already";
  } catch (error) {
    console.error(" ❌ Could not record the confirmation email:", error?.message || error);
    return "unguarded";
  }
};

// Clears the mark again when Brevo did not take the email, so the column only
// ever says "sent" for emails that really went out.
const releaseConfirmation = async (orderId) => {
  try {
    await supabase.from("orders").update({ confirmation_sent_at: null }).eq("id", orderId);
  } catch {
    // Nothing more to do: the failure is already logged.
  }
};

// ------------------------------------------------------------ public API

// Sends the order confirmation once. Call it when an order has just become
// paid. Never throws.
export const sendOrderConfirmation = async (order) => {
  try {
    if (!order?._id || order.status !== "paid") {
      console.log(` ✉️  Confirmation not sent: order ${order?.orderNumber || order?._id} is ${order?.status}, not paid.`);
      return { sent: false, reason: "not-paid" };
    }
    console.log(` ✉️  Order ${order.orderNumber} is paid: preparing the confirmation email.`);

    const { subject, html, text } = orderConfirmationEmail(order);
    const message = { to: recipient(order), subject, html, text, tags: ["order-confirmation"] };

    // Brevo not set up: just log the skip, and leave the database alone.
    if (!isEmailEnabled()) return sendEmail(message);

    const claim = await claimConfirmation(order._id);
    if (claim === "already") {
      console.log(` ✉️  Confirmation for order ${order.orderNumber} was already sent. Skipping.`);
      return { sent: false, reason: "already-sent" };
    }

    const result = await sendEmail(message);
    if (!result.sent && claim === "claimed") await releaseConfirmation(order._id);
    return result;
  } catch (error) {
    console.error(` ❌ Order confirmation email failed for ${order?._id}:`, error?.message || error);
    return { sent: false, reason: "error" };
  }
};

// Sends "shipped" / "delivered" updates. Other statuses send nothing. Never throws.
export const sendOrderStatusEmail = async (order) => {
  try {
    const email = orderStatusEmail(order);
    if (!email) return { sent: false, reason: "no-email-for-status" };
    return await sendEmail({ to: recipient(order), ...email, tags: [`order-${order.status}`] });
  } catch (error) {
    console.error(` ❌ Order status email failed for ${order?._id}:`, error?.message || error);
    return { sent: false, reason: "error" };
  }
};
