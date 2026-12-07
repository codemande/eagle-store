// Checkout: creating orders, demo payment and order status emails.
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { db, resetDb, createTable } from "./helpers/supabase-mock.js";
import { startApp, startFakeBrevo, brevoOn, settle, waitFor, visitor } from "./helpers/server.js";

let app;
let brevo;
let shopper, otherShopper, admin, fern, cactus;

const CUSTOMER = { name: "Ada Lovelace", email: "ada@example.com", phone: "+44 20 7946 0018", address: "12 Analytical Street, London" };

const addUser = async (fields) => {
  const row = {
    id: crypto.randomUUID(),
    fullname: "Someone",
    phone: `+1555${Math.floor(Math.random() * 1e7)}`,
    password_hash: await bcrypt.hash("password-123", 4),
    role: "user",
    refresh_token: null,
    ...fields,
  };
  db.users.push(row);
  return row;
};

const addProduct = (fields) => {
  const row = { id: crypto.randomUUID(), description: "", image: "", category: "indoor", stock: 0, is_featured: false, track_stock: false, ...fields };
  db.products.push(row);
  return row;
};

const as = (user) => ({
  headers: {
    cookie: `accessToken=${jwt.sign({ _id: user.id, email: user.email }, process.env.ACCESS_TOKEN_SECRET, { expiresIn: "15m" })}`,
    ...visitor(),
  },
});

const placeOrder = (user, items, customer = CUSTOMER) =>
  app.request("POST", "/api/v1/orders", { items, customer }, as(user));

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
  for (const t of ["orders", "order_items", "reviews"]) createTable(t);
  brevo.emails.length = 0;
  brevoOn(brevo);
  delete process.env.STRIPE_SECRET_KEY;

  shopper = await addUser({ email: "ada@example.com", fullname: "Ada Lovelace" });
  otherShopper = await addUser({ email: "bob@example.com", fullname: "Bob Builder" });
  admin = await addUser({ email: "owner@example.com", fullname: "Store Owner", role: "admin" });
  fern = addProduct({ name: "Boston Fern", slug: "boston-fern", price: 19.99 });
  cactus = addProduct({ name: "Barrel Cactus", slug: "barrel-cactus", price: 12.5, track_stock: true, stock: 3 });
});

test("checkout needs a logged-in shopper", async () => {
  const res = await app.request("POST", "/api/v1/orders", { items: [{ productId: fern.id, quantity: 1 }], customer: CUSTOMER }, { headers: visitor() });
  assert.equal(res.status, 401);
  assert.equal(db.orders.length, 0);
});

test("prices come from the database, not from the cart the browser sends", async () => {
  const res = await placeOrder(shopper, [
    { productId: fern.id, quantity: 2, price: 0.01, name: "Free fern" },
    { productId: cactus.id, quantity: 1, unitPrice: 0 },
  ]);
  assert.equal(res.status, 201);
  const order = res.body.data.order;
  assert.equal(order.status, "pending");
  assert.equal(order.total, 52.48, "2 x 19.99 + 12.50");
  assert.equal(order.subtotal, 52.48);
  const names = order.items.map((i) => i.productName).sort();
  assert.deepEqual(names, ["Barrel Cactus", "Boston Fern"]);
  assert.equal(order.items.find((i) => i.productName === "Boston Fern").unitPrice, 19.99);
  assert.equal(res.body.data.payment.mode, "demo");
  assert.equal(res.body.data.payment.url, `/checkout/pay/${order._id}`);
});

test("the same product twice in the cart is merged into one line", async () => {
  const res = await placeOrder(shopper, [
    { productId: fern.id, quantity: 1 },
    { productId: fern.id, quantity: 2 },
  ]);
  assert.equal(res.status, 201);
  assert.equal(res.body.data.order.items.length, 1);
  assert.equal(res.body.data.order.items[0].quantity, 3);
});

test("bad carts are refused with a clear message", async () => {
  const empty = await placeOrder(shopper, []);
  assert.equal(empty.status, 422);
  assert.match(empty.body.message, /empty/i);

  const unknown = await placeOrder(shopper, [{ productId: crypto.randomUUID(), quantity: 1 }]);
  assert.equal(unknown.status, 409);
  assert.match(unknown.body.message, /no longer available/);

  const tooMany = await placeOrder(shopper, [{ productId: cactus.id, quantity: 4 }]);
  assert.equal(tooMany.status, 409);
  assert.match(tooMany.body.message, /only 3 Barrel Cactus left/);

  const badCustomer = await placeOrder(shopper, [{ productId: fern.id, quantity: 1 }], { ...CUSTOMER, email: "not-an-email" });
  assert.equal(badCustomer.status, 422);
  assert.match(badCustomer.body.message, /valid email/);

  assert.equal(db.orders.length, 0, "nothing saved for refused carts");
});

test("demo payment marks the order paid, reduces stock and emails the confirmation once", async () => {
  const created = await placeOrder(shopper, [{ productId: cactus.id, quantity: 2 }]);
  const id = created.body.data.order._id;

  const paid = await app.request("POST", `/api/v1/orders/${id}/demo-pay`, {}, as(shopper));
  assert.equal(paid.status, 200);
  assert.equal(paid.body.data.status, "paid");
  assert.equal(paid.body.data.paymentProvider, "demo");
  assert.equal(db.products.find((p) => p.id === cactus.id).stock, 1, "3 in stock - 2 bought");

  const mail = await waitFor(() => brevo.emails[0]);
  assert.equal(mail.body.to[0].email, CUSTOMER.email);
  assert.match(mail.body.subject, /confirmed/);

  const again = await app.request("POST", `/api/v1/orders/${id}/demo-pay`, {}, as(shopper));
  assert.equal(again.status, 409, "can't pay twice");
  await settle(150);
  assert.equal(brevo.emails.length, 1, "still only one confirmation email");
  assert.equal(db.products.find((p) => p.id === cactus.id).stock, 1, "stock only reduced once");
});

test("demo payment is switched off when Stripe is set up", async () => {
  const created = await placeOrder(shopper, [{ productId: fern.id, quantity: 1 }]);
  process.env.STRIPE_SECRET_KEY = "sk_test_not_a_real_key";
  try {
    const res = await app.request("POST", `/api/v1/orders/${created.body.data.order._id}/demo-pay`, {}, as(shopper));
    assert.equal(res.status, 400);
    assert.match(res.body.message, /Stripe/);
    assert.equal(db.orders[0].status, "pending");
  } finally {
    delete process.env.STRIPE_SECRET_KEY;
  }
});

test("shoppers only see and pay for their own orders", async () => {
  const created = await placeOrder(shopper, [{ productId: fern.id, quantity: 1 }]);
  const id = created.body.data.order._id;

  const peek = await app.request("GET", `/api/v1/orders/${id}`, undefined, as(otherShopper));
  assert.equal(peek.status, 404, "other people's orders look like they don't exist");
  const pay = await app.request("POST", `/api/v1/orders/${id}/demo-pay`, {}, as(otherShopper));
  assert.equal(pay.status, 404);

  const mine = await app.request("GET", "/api/v1/orders", undefined, as(shopper));
  assert.equal(mine.body.data.length, 1);
  const theirs = await app.request("GET", "/api/v1/orders", undefined, as(otherShopper));
  assert.equal(theirs.body.data.length, 0);
});

test("only admins can list all orders or change a status", async () => {
  const created = await placeOrder(shopper, [{ productId: fern.id, quantity: 1 }]);
  const id = created.body.data.order._id;

  const list = await app.request("GET", "/api/v1/orders/admin/all", undefined, as(shopper));
  assert.equal(list.status, 403);
  const change = await app.request("PATCH", `/api/v1/orders/${id}/status`, { status: "shipped" }, as(shopper));
  assert.equal(change.status, 403);
  assert.equal(db.orders[0].status, "pending");

  const adminList = await app.request("GET", "/api/v1/orders/admin/all", undefined, as(admin));
  assert.equal(adminList.status, 200);
  assert.equal(adminList.body.data.length, 1);
});

test("status emails: shipped sends once, saving the same status again sends nothing", async () => {
  const created = await placeOrder(shopper, [{ productId: fern.id, quantity: 1 }]);
  const id = created.body.data.order._id;
  await app.request("POST", `/api/v1/orders/${id}/demo-pay`, {}, as(shopper));
  await waitFor(() => brevo.emails.length === 1);

  const shipped = await app.request("PATCH", `/api/v1/orders/${id}/status`, { status: "shipped" }, as(admin));
  assert.equal(shipped.status, 200);
  const mail = await waitFor(() => brevo.emails[1]);
  assert.match(mail.body.subject, /on its way/);

  const repeat = await app.request("PATCH", `/api/v1/orders/${id}/status`, { status: "shipped" }, as(admin));
  assert.equal(repeat.status, 200);
  await settle(150);
  assert.equal(brevo.emails.length, 2, "no second shipped email");

  await app.request("PATCH", `/api/v1/orders/${id}/status`, { status: "delivered" }, as(admin));
  const delivered = await waitFor(() => brevo.emails[2]);
  assert.match(delivered.body.subject, /delivered/);
});

test("an invalid status is refused", async () => {
  const created = await placeOrder(shopper, [{ productId: fern.id, quantity: 1 }]);
  const res = await app.request("PATCH", `/api/v1/orders/${created.body.data.order._id}/status`, { status: "teleported" }, as(admin));
  assert.equal(res.status, 422);
});

test("a shopper can cancel an unpaid order but not a paid one", async () => {
  const first = await placeOrder(shopper, [{ productId: fern.id, quantity: 1 }]);
  const cancel = await app.request("POST", `/api/v1/orders/${first.body.data.order._id}/cancel`, {}, as(shopper));
  assert.equal(cancel.status, 200);
  assert.equal(cancel.body.data.status, "cancelled");
  const mail = await waitFor(() => brevo.emails[0]);
  assert.match(mail.body.subject, /cancelled/);

  const second = await placeOrder(shopper, [{ productId: fern.id, quantity: 1 }]);
  const id = second.body.data.order._id;
  await app.request("POST", `/api/v1/orders/${id}/demo-pay`, {}, as(shopper));
  const refused = await app.request("POST", `/api/v1/orders/${id}/cancel`, {}, as(shopper));
  assert.equal(refused.status, 409);
});
