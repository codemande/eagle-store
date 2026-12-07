// "Try the admin demo": the shared read-only admin account.
//   GET  /api/v1/auth/demo-login   is the demo switched on?
//   POST /api/v1/auth/demo-login   log in as the demo admin
// The demo admin can read every admin page, but every write is refused with
// 403 + code DEMO_READ_ONLY, and customer details are masked.
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { db, resetDb, createTable } from "./helpers/supabase-mock.js";
import { startApp, startFakeBrevo, brevoOn, settle, visitor } from "./helpers/server.js";

let app;
let brevo;

const DEMO_EMAIL = "demo-admin@eaglestore.example";
const SHOPPER = { name: "Grace Hopper", email: "grace.hopper@example.com", phone: "+1 202 555 0147", address: "42 Navy Yard Road, Arlington, VA" };

const addUser = async (fields) => {
  const row = {
    id: crypto.randomUUID(),
    fullname: "Someone",
    phone: `+1555${Math.floor(Math.random() * 1e7)}`,
    password_hash: await bcrypt.hash("password-123", 4),
    role: "user",
    refresh_token: null,
    forgot_password_token: null,
    forgot_password_expiry: null,
    ...fields,
  };
  db.users.push(row);
  return row;
};

const cookieHeader = (res) =>
  res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .filter((c) => !c.endsWith("="))
    .join("; ");

const loginCookie = (user) =>
  `accessToken=${jwt.sign({ _id: user.id, email: user.email }, process.env.ACCESS_TOKEN_SECRET, { expiresIn: "15m" })}`;

const demoLogin = () => app.request("POST", "/api/v1/auth/demo-login", {}, { headers: visitor() });

const as = (cookie) => ({ headers: { cookie, ...visitor() } });

let demo, admin, shopper, product, order;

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
  for (const t of ["orders", "order_items", "reviews", "wishlist_items"]) createTable(t);
  brevo.emails.length = 0;
  brevoOn(brevo);
  process.env.ENABLE_DEMO_ADMIN = "true";
  delete process.env.DEMO_ADMIN_EMAIL;
  delete process.env.DEMO_SESSION_HOURS;

  demo = await addUser({ email: DEMO_EMAIL, fullname: "Demo Admin", role: "demo_admin" });
  admin = await addUser({ email: "owner@example.com", fullname: "Store Owner", role: "admin" });
  shopper = await addUser({ email: SHOPPER.email, fullname: SHOPPER.name });

  product = { id: crypto.randomUUID(), name: "Snake Plant", slug: "snake-plant", description: "Tough", price: 25, image: "", category: "indoor", stock: 0, is_featured: false, track_stock: false };
  db.products.push(product);
  order = { id: crypto.randomUUID(), user_id: shopper.id, status: "paid", subtotal: 25, shipping_fee: 0, total: 25, currency: "usd", shipping_address: SHOPPER, payment_provider: "stripe", payment_reference: "cs_test_secret123", created_at: new Date().toISOString() };
  db.orders.push(order);
  db.order_items.push({ id: crypto.randomUUID(), order_id: order.id, product_id: product.id, product_name: "Snake Plant", unit_price: 25, quantity: 1 });
  db.reviews.push({ id: crypto.randomUUID(), product_id: product.id, user_id: shopper.id, rating: 5, title: "Great", body: "Lovely plant, arrived healthy." });
});

test("is off unless ENABLE_DEMO_ADMIN=true", async () => {
  delete process.env.ENABLE_DEMO_ADMIN;
  const status = await app.request("GET", "/api/v1/auth/demo-login");
  assert.equal(status.status, 200);
  assert.equal(status.body.data.enabled, false);

  const res = await demoLogin();
  assert.equal(res.status, 404);
  assert.equal(res.headers.getSetCookie().length, 0, "no cookie when off");
});

test("logs in as the demo admin with a short session and no refresh token", async () => {
  const status = await app.request("GET", "/api/v1/auth/demo-login");
  assert.equal(status.body.data.enabled, true);

  const res = await demoLogin();
  assert.equal(res.status, 200);
  assert.equal(res.body.data.user.role, "demo_admin");
  assert.equal(res.body.data.user.passwordHash, undefined, "no secrets in the reply");

  const cookies = res.headers.getSetCookie();
  const access = cookies.find((c) => c.startsWith("accessToken="));
  assert.ok(access && /HttpOnly/i.test(access), "httpOnly access cookie");
  assert.match(access, /Max-Age=7200/, "2 hours by default");
  assert.ok(!cookies.some((c) => /^refreshToken=[^;]+/.test(c)), "no refresh token is issued");
  assert.equal(db.users.find((u) => u.id === demo.id).refresh_token, null, "nothing written to the user row");

  const me = await app.request("GET", "/api/v1/auth/current-user", undefined, as(cookieHeader(res)));
  assert.equal(me.status, 200);
  assert.equal(me.body.data.email, DEMO_EMAIL);
});

test("can read the admin pages, with customer details masked", async () => {
  const cookie = cookieHeader(await demoLogin());

  const all = await app.request("GET", "/api/v1/orders/admin/all", undefined, as(cookie));
  assert.equal(all.status, 200);
  assert.equal(all.body.data.length, 1);
  const one = await app.request("GET", `/api/v1/orders/${order.id}`, undefined, as(cookie));
  assert.equal(one.status, 200);

  for (const body of [all.body.data[0], one.body.data]) {
    const text = JSON.stringify(body);
    for (const secret of [SHOPPER.email, "Hopper", "Navy Yard", "0147", "cs_test_secret123"]) {
      assert.ok(!text.includes(secret), `"${secret}" must not be shown to the demo admin`);
    }
    assert.equal(body.total, 25, "order data itself is still there");
    assert.equal(body.items[0].productName, "Snake Plant");
  }
  assert.equal(all.body.data[0].customer.fullname, "Grace H.");
  assert.equal(all.body.data[0].customer.email, "g•••@•••.com");
  assert.equal(one.body.data.shippingAddress.address, "Hidden in demo mode");

  // The real admin still sees everything.
  const real = await app.request("GET", "/api/v1/orders/admin/all", undefined, as(loginCookie(admin)));
  assert.equal(real.body.data[0].customer.email, SHOPPER.email);
});

test("every write is refused with DEMO_READ_ONLY, and nothing changes or is emailed", async () => {
  const cookie = cookieHeader(await demoLogin());
  const reviewId = db.reviews[0].id;
  const writes = [
    ["POST", "/api/v1/products", { name: "Fake", price: 1, description: "x", category: "indoor" }],
    ["PUT", `/api/v1/products/${product.id}`, { price: 1 }],
    ["PATCH", `/api/v1/products/${product.id}`, { price: 1 }],
    ["DELETE", `/api/v1/products/${product.id}`],
    ["POST", "/api/v1/products/upload-image", {}],
    ["PATCH", `/api/v1/orders/${order.id}/status`, { status: "shipped" }],
    ["POST", `/api/v1/orders/${order.id}/cancel`, {}],
    ["POST", "/api/v1/orders", { items: [{ productId: product.id, quantity: 1 }], customer: SHOPPER }],
    ["DELETE", `/api/v1/reviews/${reviewId}`],
    ["POST", "/api/v1/reviews", { productId: product.id, rating: 1, body: "Spam spam spam spam" }],
    ["POST", "/api/v1/wishlist", { productId: product.id }],
    ["POST", "/api/v1/auth/change-password", { oldPassword: "a", newPassword: "b-password-1" }],
    ["POST", "/api/v1/auth/resend-email-verification", {}],
  ];
  for (const [method, path, body] of writes) {
    const res = await app.request(method, path, body, as(cookie));
    assert.equal(res.status, 403, `${method} ${path} should be refused`);
    assert.equal(res.body.code, "DEMO_READ_ONLY", `${method} ${path} code`);
    assert.match(res.body.message, /read-only/);
  }

  assert.equal(db.products.length, 1);
  assert.equal(db.products[0].price, 25);
  assert.equal(db.orders.length, 1);
  assert.equal(db.orders[0].status, "paid");
  assert.equal(db.reviews.length, 1);
  assert.equal(db.wishlist_items.length, 0);
  await settle(150);
  assert.equal(brevo.emails.length, 0, "no emails sent");
});

test("the real admin is unaffected", async () => {
  const res = await app.request("PATCH", `/api/v1/orders/${order.id}/status`, { status: "shipped" }, as(loginCookie(admin)));
  assert.equal(res.status, 200);
  assert.equal(db.orders[0].status, "shipped");
});

test("never logs in to a real admin, even if DEMO_ADMIN_EMAIL points at one", async () => {
  process.env.DEMO_ADMIN_EMAIL = admin.email;
  const res = await demoLogin();
  assert.equal(res.status, 503);
  assert.equal(res.headers.getSetCookie().length, 0);

  db.users = db.users.filter((u) => u.id !== demo.id);
  delete process.env.DEMO_ADMIN_EMAIL;
  const missing = await demoLogin();
  assert.equal(missing.status, 503, "no demo account yet: friendly 503");
});

test("the demo account can't log in with a password or get reset emails", async () => {
  const login = await app.request("POST", "/api/v1/auth/login", { email: DEMO_EMAIL, password: "password-123" }, { headers: visitor() });
  assert.equal(login.status, 401);

  const forgot = await app.request("POST", "/api/v1/auth/forgot-password", { email: DEMO_EMAIL }, { headers: visitor() });
  assert.equal(forgot.status, 200, "same answer as for any email");
  await settle(150);
  assert.equal(brevo.emails.length, 0);
  assert.equal(db.users.find((u) => u.id === demo.id).forgot_password_token, null);
});

test("switching the demo off ends demo sessions straight away", async () => {
  const cookie = cookieHeader(await demoLogin());
  process.env.ENABLE_DEMO_ADMIN = "false";
  const res = await app.request("GET", "/api/v1/orders/admin/all", undefined, as(cookie));
  assert.equal(res.status, 401);
});

test("a shopper still can't open the admin pages", async () => {
  const res = await app.request("GET", "/api/v1/orders/admin/all", undefined, as(loginCookie(shopper)));
  assert.equal(res.status, 403);
  assert.equal(res.body.code, undefined);
});

test("demo logins are rate limited", async () => {
  const headers = visitor();
  let last;
  for (let i = 0; i < 21; i += 1) {
    last = await app.request("POST", "/api/v1/auth/demo-login", {}, { headers });
  }
  assert.equal(last.status, 429);
});
