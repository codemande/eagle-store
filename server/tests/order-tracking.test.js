// Order tracker dates: shipped_at, delivered_at and cancelled_at are set when
// the status changes, and moving back clears the later dates.
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { db, resetDb, createTable, missingColumns } from "./helpers/supabase-mock.js";
import { startApp, startFakeBrevo, brevoOn, settle, visitor } from "./helpers/server.js";

let app;
let brevo;
let shopper, admin, fern;

const CUSTOMER = { name: "Ada Lovelace", email: "ada@example.com", phone: "+44 20 7946 0018", address: "12 Analytical Street, London" };

const addUser = async (fields) => {
  const row = {
    id: crypto.randomUUID(),
    fullname: "Someone",
    phone: `+1555${Math.floor(1e6 + Math.random() * 9e6)}`,
    password_hash: await bcrypt.hash("password-123", 4),
    role: "user",
    refresh_token: null,
    ...fields,
  };
  db.users.push(row);
  return row;
};

const as = (user) => ({
  headers: {
    cookie: `accessToken=${jwt.sign({ _id: user.id, email: user.email }, process.env.ACCESS_TOKEN_SECRET, { expiresIn: "15m" })}`,
    ...visitor(),
  },
});

const paidOrder = async () => {
  const created = await app.request("POST", "/api/v1/orders", { items: [{ productId: fern.id, quantity: 1 }], customer: CUSTOMER }, as(shopper));
  const id = created.body.data.order._id;
  await app.request("POST", `/api/v1/orders/${id}/demo-pay`, {}, as(shopper));
  return id;
};

const setStatus = (id, status) =>
  app.request("PATCH", `/api/v1/orders/${id}/status`, { status }, as(admin));

before(async () => {
  brevo = await startFakeBrevo();
  app = await startApp();
});
after(async () => {
  await app.close();
  await brevo.close();
});
afterEach(() => settle(100));
beforeEach(async () => {
  resetDb();
  for (const t of ["orders", "order_items"]) createTable(t);
  brevo.emails.length = 0;
  brevoOn(brevo);
  delete process.env.STRIPE_SECRET_KEY;
  shopper = await addUser({ email: "ada@example.com", fullname: "Ada Lovelace" });
  admin = await addUser({ email: "owner@example.com", fullname: "Store Owner", role: "admin" });
  fern = { id: crypto.randomUUID(), name: "Boston Fern", slug: "boston-fern", price: 19.99, description: "", image: "", category: "indoor", stock: 0, is_featured: false, track_stock: false };
  db.products.push(fern);
});

test("shipped and delivered dates are recorded and returned to the buyer", async () => {
  const id = await paidOrder();
  const paid = await app.request("GET", `/api/v1/orders/${id}`, undefined, as(shopper));
  assert.ok(paid.body.data.paidAt, "paid date set");
  assert.equal(paid.body.data.shippedAt ?? null, null);

  const shipped = await setStatus(id, "shipped");
  assert.equal(shipped.status, 200);
  assert.ok(shipped.body.data.shippedAt, "shipped date set");
  assert.equal(shipped.body.data.deliveredAt, null);

  await setStatus(id, "delivered");
  const order = (await app.request("GET", `/api/v1/orders/${id}`, undefined, as(shopper))).body.data;
  assert.equal(order.status, "delivered");
  assert.ok(order.shippedAt);
  assert.ok(order.deliveredAt);
  assert.ok(new Date(order.deliveredAt) >= new Date(order.shippedAt));

  const list = (await app.request("GET", "/api/v1/orders", undefined, as(shopper))).body.data;
  assert.ok(list[0].deliveredAt, "the My Orders list has the dates too");
});

test("saving the same status again keeps the original date", async () => {
  const id = await paidOrder();
  await setStatus(id, "shipped");
  const first = db.orders[0].shipped_at;
  await new Promise((r) => setTimeout(r, 5));
  await setStatus(id, "shipped");
  assert.equal(db.orders[0].shipped_at, first);
});

test("moving an order back clears the later dates", async () => {
  const id = await paidOrder();
  await setStatus(id, "shipped");
  await setStatus(id, "delivered");
  await setStatus(id, "shipped");
  assert.ok(db.orders[0].shipped_at);
  assert.equal(db.orders[0].delivered_at, null);

  await setStatus(id, "paid");
  assert.equal(db.orders[0].shipped_at, null);
});

test("cancelling records the date, by the admin or by the buyer", async () => {
  const id = await paidOrder();
  const res = await setStatus(id, "cancelled");
  assert.ok(res.body.data.cancelledAt);
  assert.ok(res.body.data.paidAt, "the paid date is kept, so the tracker shows how far it got");

  const created = await app.request("POST", "/api/v1/orders", { items: [{ productId: fern.id, quantity: 1 }], customer: CUSTOMER }, as(shopper));
  const unpaid = created.body.data.order._id;
  const cancel = await app.request("POST", `/api/v1/orders/${unpaid}/cancel`, {}, as(shopper));
  assert.equal(cancel.body.data.status, "cancelled");
  assert.ok(cancel.body.data.cancelledAt);
});

test("without the date columns the status still changes (dates are just missing)", async () => {
  const id = await paidOrder();
  missingColumns.orders = ["shipped_at", "delivered_at", "cancelled_at"];
  const res = await setStatus(id, "shipped");
  assert.equal(res.status, 200);
  assert.equal(res.body.data.status, "shipped");
  assert.equal(db.orders[0].status, "shipped");
  assert.equal(db.orders[0].shipped_at, undefined);
});
