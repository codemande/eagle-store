// The shared branded email layout (utils/order-emails.js) after it was opened
// up for the account and contact emails: order emails must look the same.
import { test } from "node:test";
import assert from "node:assert/strict";
import { orderConfirmationEmail, layout } from "../src/utils/order-emails.js";
import { passwordResetEmail } from "../src/utils/account-emails.js";

const order = {
  _id: "11111111-1111-1111-1111-111111111111",
  orderNumber: "ES-1001",
  status: "paid",
  currency: "usd",
  subtotal: 30,
  shippingFee: 0,
  total: 30,
  items: [{ productName: "Snake Plant", quantity: 2, unitPrice: 15, lineTotal: 30 }],
  shippingAddress: { name: "Jo Green", email: "jo@example.com", address: "1 Leaf Lane, Springfield", phone: "+15551234567" },
};

test("order confirmation keeps its button, link and order footer", () => {
  const { html } = orderConfirmationEmail(order);
  assert.match(html, /View your order/);
  assert.match(html, /Button not working\? Copy this link/);
  assert.match(html, /\/orders\/11111111-1111-1111-1111-111111111111/);
  assert.match(html, /because you placed an order at Eagle Store/);
});

test("layout without a button leaves the button and its fallback link out", () => {
  const html = layout({ preheader: "p", heading: "Hello", intro: "Hi", footerNote: "Custom footer." });
  assert.doesNotMatch(html, /Button not working/);
  assert.match(html, /Custom footer\./);
  assert.doesNotMatch(html, /placed an order/);
});

test("password reset email has its own footer, not the order one", () => {
  const { html, text } = passwordResetEmail({ fullname: "Jo Green" }, "https://x.test/reset-password/abc", 20);
  assert.match(html, /reset the password of your Eagle Store account/);
  assert.doesNotMatch(html, /placed an order/);
  assert.match(text, /https:\/\/x\.test\/reset-password\/abc/);
  assert.match(html, /Hi Jo,/);
});
