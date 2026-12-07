// Order emails: the confirmation sent when an order is paid, and the update
// sent when an admin marks it shipped or delivered. Sent through Brevo
// (utils/brevo.js). Every function here is safe to call without awaiting:
// they never throw, so an email problem can't block a payment.

import { supabase } from "../db/supabase.js";
import { isEmailEnabled, sendEmail } from "./brevo.js";
import { clientBaseUrl, isLiveKey } from "./payments.js";

export const STORE_NAME = () => String(process.env.MAIL_FROM_NAME || "").trim() || "Eagle Store";

export const escapeHtml = (value) =>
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

const orderUrl = (order) => `${siteUrl()}/orders/${order._id}`;
const recipient = (order) => ({
  email: order.shippingAddress?.email,
  name: order.shippingAddress?.name,
});
const firstName = (order) => String(order.shippingAddress?.name || "").trim().split(/\s+/)[0] || "there";

// ------------------------------------------------------------- brand

// Eagle Store's look, taken from the website (client/src/styles and
// client/index.html): brand green #4a891c, deep green #084d08 for the
// "EAGLE STORE" wordmark (Londrina Shadow), soft green #ecf4d3 footer, Roboto
// text. Mail apps ignore CSS files, so everything below is inline styles.
export const C = {
  green: "#4a891c",
  deep: "#084d08",
  soft: "#ecf4d3",
  softer: "#f6faf2",
  line: "#e3e8dc",
  ink: "#1f2a18",
  text: "#3f4a3a",
  muted: "#7a8475",
  page: "#eef0eb",
};
export const FONT = "Roboto, 'Helvetica Neue', Helvetica, Arial, sans-serif";
const WORDMARK_FONT = "'Londrina Shadow', 'Arial Black', Impact, sans-serif";

// The shop's public address (logo, links). SITE_URL if set, otherwise the
// first CLIENT_URL entry.
export const siteUrl = () =>
  String(process.env.SITE_URL || "").trim().replace(/^["']|["']$/g, "").replace(/\/+$/, "") || clientBaseUrl();

// Mail apps load the logo from the internet, so it needs a public https
// address. EMAIL_LOGO_URL wins; otherwise the site's own /plant-logo.png.
// On localhost no mail app can reach it, so the header shows the wordmark only.
const logoUrl = () => {
  const custom = String(process.env.EMAIL_LOGO_URL || "").trim().replace(/^["']|["']$/g, "");
  const url = custom || `${siteUrl()}/plant-logo.png`;
  return /^https:\/\//i.test(url) && !/\/\/(localhost|127\.0\.0\.1)/i.test(url) ? url : null;
};

const STATUS_STYLE = {
  paid: { label: "Paid", bg: "#e6f4dc", fg: "#2f5d10" },
  shipped: { label: "Shipped", bg: "#e3eefc", fg: "#1f4f8f" },
  delivered: { label: "Delivered", bg: "#dff3ee", fg: "#17614f" },
  cancelled: { label: "Cancelled", bg: "#fdf0f0", fg: "#a33a3a" },
};

const badge = (status) => {
  const s = STATUS_STYLE[status];
  if (!s) return "";
  return `<span style="display:inline-block;padding:4px 12px;border-radius:999px;background:${s.bg};color:${s.fg};font-size:12px;font-weight:bold;letter-spacing:.4px;text-transform:uppercase;">${s.label}</span>`;
};

// Paid > Shipped > Delivered progress line for the delivery emails.
const tracker = (status) => {
  const steps = ["paid", "shipped", "delivered"];
  const reached = steps.indexOf(status);
  if (reached < 0) return "";
  const cells = steps.map((step, i) => {
    const done = i <= reached;
    const dot = done
      ? `<div style="width:26px;height:26px;line-height:26px;margin:0 auto;border-radius:50%;background:${C.green};color:#ffffff;font-size:14px;font-weight:bold;">&#10003;</div>`
      : `<div style="width:22px;height:22px;margin:0 auto;border-radius:50%;border:2px solid ${C.line};background:#ffffff;"></div>`;
    return `<td align="center" width="33%" style="padding:0 4px;font-family:${FONT};">
        ${dot}
        <div style="margin-top:6px;font-size:12px;font-weight:${done ? "bold" : "normal"};color:${done ? C.deep : C.muted};">${STATUS_STYLE[step].label}</div>
      </td>`;
  }).join("");
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 24px;padding:16px 8px;background:${C.softer};border-radius:10px;">
    <tr>${cells}</tr>
  </table>`;
};

// ------------------------------------------------------------- HTML layout

// One email-safe layout (tables and inline styles, which every mail app
// understands) shared by all store emails (orders, password reset, contact).
// buttonText/buttonUrl are optional; footerNote replaces the line saying why
// the reader got the email.
const ORDER_FOOTER_NOTE = "You are getting this email because you placed an order at";
export const layout = ({ preheader, heading, intro, body = "", buttonText, buttonUrl, status, footerNote }) => {
  const site = siteUrl();
  const logo = logoUrl();
  const year = new Date().getFullYear();
  const link = (href, label) =>
    `<a href="${escapeHtml(href)}" style="color:${C.deep};text-decoration:none;font-weight:bold;">${label}</a>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(heading)}</title>
<link href="https://fonts.googleapis.com/css2?family=Londrina+Shadow&family=Roboto:wght@400;700&display=swap" rel="stylesheet">
<style>
  @media (max-width: 480px) {
    .es-pad { padding-left: 18px !important; padding-right: 18px !important; }
    .es-h1 { font-size: 22px !important; }
    .es-btn a { display: block !important; text-align: center !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.page};font-family:${FONT};color:${C.ink};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page};padding:24px 10px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid ${C.line};">

      <!-- Header: logo + wordmark, like the website -->
      <tr><td class="es-pad" style="background:${C.soft};padding:20px 32px;">
        <a href="${escapeHtml(site)}" style="text-decoration:none;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            ${logo ? `<td style="padding-right:10px;vertical-align:middle;"><img src="${escapeHtml(logo)}" width="48" height="48" alt="" style="display:block;border:0;width:48px;height:48px;"></td>` : ""}
            <td style="vertical-align:middle;font-family:${WORDMARK_FONT};font-size:28px;line-height:1;color:${C.deep};letter-spacing:1px;">EAGLE STORE</td>
          </tr></table>
        </a>
      </td></tr>
      <tr><td style="height:4px;line-height:4px;font-size:0;background:${C.green};">&nbsp;</td></tr>

      <!-- Body -->
      <tr><td class="es-pad" style="padding:32px;">
        ${status ? `<div style="margin:0 0 14px;">${badge(status)}</div>` : ""}
        <h1 class="es-h1" style="margin:0 0 12px;font-family:${FONT};font-size:26px;line-height:1.25;color:${C.ink};">${escapeHtml(heading)}</h1>
        <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:${C.text};">${intro}</p>
        ${body}
        ${buttonUrl ? `<table role="presentation" cellpadding="0" cellspacing="0" class="es-btn" style="margin:28px 0 8px;">
          <tr><td style="border-radius:999px;background:${C.green};">
            <a href="${escapeHtml(buttonUrl)}" style="display:inline-block;padding:13px 30px;font-family:${FONT};color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;border-radius:999px;">${escapeHtml(buttonText)}</a>
          </td></tr>
        </table>
        <p style="margin:12px 0 0;font-size:12px;line-height:1.5;color:${C.muted};word-break:break-all;">
          Button not working? Copy this link: <a href="${escapeHtml(buttonUrl)}" style="color:${C.green};">${escapeHtml(buttonUrl)}</a>
        </p>` : ""}
      </td></tr>

      <!-- Footer: same soft green as the website footer -->
      <tr><td class="es-pad" align="center" style="background:${C.soft};padding:24px 32px;">
        <div style="font-family:${WORDMARK_FONT};font-size:20px;color:${C.deep};letter-spacing:1px;">EAGLE STORE</div>
        <div style="margin:10px 0 12px;font-size:13px;">
          ${link(site, "Home")} &nbsp;&middot;&nbsp; ${link(`${site}/shop`, "Shop")} &nbsp;&middot;&nbsp; ${link(`${site}/orders`, "My orders")} &nbsp;&middot;&nbsp; ${link(`${site}/contact`, "Contact")}
        </div>
        <div style="font-size:12px;line-height:1.5;color:${C.muted};">
          ${escapeHtml(footerNote || `${ORDER_FOOTER_NOTE} ${STORE_NAME()}.`)}<br>
          This is a demo store: no real items are shipped and no real money is charged.<br>
          &copy; ${year} ${escapeHtml(STORE_NAME())}
        </div>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
};

const itemsTable = (order, totalLabel = "Total paid") => {
  const rows = (order.items || []).map((item) => `
    <tr>
      <td style="padding:12px 0;border-bottom:1px solid ${C.line};font-size:14px;color:${C.ink};">
        <strong>${escapeHtml(item.productName)}</strong><br>
        <span style="font-size:13px;color:${C.muted};">${item.quantity} × ${money(item.unitPrice, order.currency)}</span>
      </td>
      <td align="right" style="padding:12px 0;border-bottom:1px solid ${C.line};font-size:14px;color:${C.ink};white-space:nowrap;">${money(item.lineTotal, order.currency)}</td>
    </tr>`).join("");

  const shipping = Number(order.shippingFee) > 0 ? money(order.shippingFee, order.currency) : "Free";

  return `
  <div style="margin:0 0 6px;font-size:12px;font-weight:bold;letter-spacing:.6px;text-transform:uppercase;color:${C.green};">Order #${escapeHtml(order.orderNumber)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-top:2px solid ${C.green};">
    ${rows}
    <tr><td style="padding:12px 0 4px;font-size:14px;color:${C.text};">Subtotal</td>
        <td align="right" style="padding:12px 0 4px;font-size:14px;color:${C.ink};">${money(order.subtotal, order.currency)}</td></tr>
    <tr><td style="padding:4px 0;font-size:14px;color:${C.text};">Shipping</td>
        <td align="right" style="padding:4px 0;font-size:14px;color:${C.ink};">${shipping}</td></tr>
    <tr><td style="padding:10px 0 0;font-size:17px;font-weight:bold;color:${C.ink};">${escapeHtml(totalLabel)}</td>
        <td align="right" style="padding:10px 0 0;font-size:17px;font-weight:bold;color:${C.deep};">${money(order.total, order.currency)}</td></tr>
  </table>`;
};

const addressBlock = (order) => {
  const a = order.shippingAddress || {};
  const lines = [a.name, a.address, a.phone, a.email].filter(Boolean).map(escapeHtml);
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;background:${C.softer};border-left:4px solid ${C.green};border-radius:8px;">
    <tr><td style="padding:16px 18px;">
      <div style="font-size:12px;font-weight:bold;letter-spacing:.6px;text-transform:uppercase;color:${C.green};margin-bottom:6px;">Shipping to</div>
      <div style="font-size:14px;line-height:1.6;color:${C.ink};">${lines.join("<br>")}</div>
    </td></tr>
  </table>`;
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
    status: "paid",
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
    `${STORE_NAME()} - ${siteUrl()}/shop (demo store: no real items are shipped)`,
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
    body: tracker(order.status) + itemsTable(order, copy.totalLabel || "Total paid") + (copy.noAddress ? "" : addressBlock(order)),
    buttonText: copy.buttonText || "View your order",
    buttonUrl: url,
    status: order.status,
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
    `${copy.buttonText || "View your order"}: ${url}`,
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
