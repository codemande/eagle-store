// Admin > Users: real admins can list accounts and delete shopper accounts.
//   GET    /api/v1/admin/users
//   DELETE /api/v1/admin/users/:id
// The read-only demo admin can't use either, and admins can't be deleted.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { db, resetDb, createTable, checks } from "./helpers/supabase-mock.js";
import { startApp, visitor } from "./helpers/server.js";

let app;
let admin, otherAdmin, demo, shopper, bystander, product, order;

const addUser = (fields) => {
  const row = {
    id: crypto.randomUUID(),
    fullname: "Someone",
    phone: `+1555${Math.floor(Math.random() * 1e7)}`,
    password_hash: "$2b$04$secret-hash-that-must-never-leak",
    role: "user",
    is_email_verified: true,
    refresh_token: "refresh-token-secret",
    forgot_password_token: "forgot-token-secret",
    email_verification_token: "verify-token-secret",
    shipping_address: "1 Private Lane, Hidden Town",
    created_at: new Date().toISOString(),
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

const list = (user) => app.request("GET", "/api/v1/admin/users", undefined, user ? as(user) : { headers: visitor() });
const remove = (user, id) => app.request("DELETE", `/api/v1/admin/users/${id}`, undefined, as(user));

before(async () => {
  app = await startApp();
});
after(async () => {
  await app.close();
});
beforeEach(() => {
  resetDb();
  for (const t of ["orders", "order_items", "reviews", "wishlist_items", "contact_replies"]) createTable(t);
  process.env.ENABLE_DEMO_ADMIN = "true";

  admin = addUser({ email: "owner@example.com", fullname: "Store Owner", role: "admin" });
  otherAdmin = addUser({ email: "partner@example.com", fullname: "Co Owner", role: "admin" });
  demo = addUser({ email: "demo-admin@eaglestore.example", fullname: "Demo Admin", role: "demo_admin" });
  shopper = addUser({ email: "grace@example.com", fullname: "Grace Hopper" });
  bystander = addUser({ email: "alan@example.com", fullname: "Alan Turing", is_email_verified: false });

  product = { id: crypto.randomUUID(), name: "Snake Plant", slug: "snake-plant", description: "Tough", price: 25, image: "", category: "indoor", stock: 0, is_featured: false, track_stock: false };
  db.products.push(product);
  order = { id: crypto.randomUUID(), user_id: shopper.id, status: "paid", subtotal: 25, shipping_fee: 0, total: 25, currency: "usd", shipping_address: { name: "Grace Hopper", email: "grace@example.com" }, created_at: new Date().toISOString() };
  db.orders.push(order);
  db.order_items.push({ id: crypto.randomUUID(), order_id: order.id, product_id: product.id, product_name: "Snake Plant", unit_price: 25, quantity: 1 });
  db.reviews.push({ id: crypto.randomUUID(), product_id: product.id, user_id: shopper.id, rating: 5, body: "Lovely plant." });
  db.reviews.push({ id: crypto.randomUUID(), product_id: product.id, user_id: bystander.id, rating: 4, body: "Nice plant." });
  db.wishlist_items.push({ id: crypto.randomUUID(), user_id: shopper.id, product_id: product.id });
  const msg = { id: crypto.randomUUID(), name: "Grace Hopper", email: "grace@example.com", message: "Hello", user_id: shopper.id, created_at: new Date().toISOString() };
  db.contact_messages.push(msg);
  db.contact_replies.push({ id: crypto.randomUUID(), message_id: msg.id, author_role: "customer", author_id: shopper.id, body: "Thanks" });
});

test("an admin sees every account with order counts and no secrets", async () => {
  const res = await list(admin);
  assert.equal(res.status, 200);
  const users = res.body.data.users;
  assert.equal(users.length, 5);

  const grace = users.find((u) => u.email === shopper.email);
  assert.equal(grace._id, shopper.id);
  assert.equal(grace.fullname, "Grace Hopper");
  assert.equal(grace.role, "user");
  assert.equal(grace.isEmailVerified, true);
  assert.equal(grace.orderCount, 1);
  assert.equal(users.find((u) => u.email === bystander.email).orderCount, 0);
  assert.equal(users.find((u) => u.email === bystander.email).isEmailVerified, false);

  const text = JSON.stringify(res.body);
  for (const secret of ["secret-hash", "refresh-token-secret", "forgot-token-secret", "verify-token-secret", "Private Lane", "passwordHash", "refreshToken"]) {
    assert.ok(!text.includes(secret), `"${secret}" must never be sent`);
  }
});

test("shoppers, visitors and the demo admin can't list users", async () => {
  assert.equal((await list()).status, 401);
  assert.equal((await list(shopper)).status, 403);

  const demoRes = await list(demo);
  assert.equal(demoRes.status, 403);
  assert.ok(!JSON.stringify(demoRes.body).includes(shopper.email));
});

test("the demo admin can't delete anyone", async () => {
  const res = await remove(demo, bystander.id);
  assert.equal(res.status, 403);
  assert.equal(res.body.code, "DEMO_READ_ONLY");
  assert.ok(db.users.some((u) => u.id === bystander.id));
});

test("a shopper can't delete anyone", async () => {
  const res = await remove(shopper, bystander.id);
  assert.equal(res.status, 403);
  assert.ok(db.users.some((u) => u.id === bystander.id));
});

test("an admin can't delete themselves, another admin or the demo admin", async () => {
  const self = await remove(admin, admin.id);
  assert.equal(self.status, 403);
  assert.match(self.body.message, /your own account/);

  for (const target of [otherAdmin, demo]) {
    const res = await remove(admin, target.id);
    assert.equal(res.status, 403, `${target.role} is protected`);
    assert.match(res.body.message, /Admin accounts/);
  }
  assert.equal(db.users.length, 5);
});

test("unknown or malformed ids answer 404 / 422", async () => {
  assert.equal((await remove(admin, crypto.randomUUID())).status, 404);
  assert.equal((await remove(admin, "not-a-uuid")).status, 422);
});

test("deleting a shopper keeps their orders and messages but removes reviews and wishlist", async () => {
  const res = await remove(admin, shopper.id);
  assert.equal(res.status, 200);
  assert.equal(res.body.data._id, shopper.id);

  assert.ok(!db.users.some((u) => u.id === shopper.id), "account removed");
  assert.equal(db.orders.length, 1, "order kept for the store's records");
  assert.equal(db.orders[0].user_id, null, "order unlinked");
  assert.equal(db.order_items.length, 1);
  assert.equal(db.contact_messages[0].user_id, null, "message kept, unlinked");
  assert.equal(db.contact_replies[0].author_id, null);
  assert.equal(db.wishlist_items.length, 0);
  assert.deepEqual(db.reviews.map((r) => r.user_id), [bystander.id], "only their own reviews removed");

  // The deleted account's session stops working at once.
  const me = await app.request("GET", "/api/v1/auth/current-user", undefined, as(shopper));
  assert.equal(me.status, 401);

  // The admin order list still shows the order, using the order's own copy of the name.
  const orders = await app.request("GET", "/api/v1/orders/admin/all", undefined, as(admin));
  assert.equal(orders.status, 200);
  assert.equal(orders.body.data.length, 1);
  assert.ok(!orders.body.data[0].customer, "no linked account");
  assert.equal(orders.body.data[0].shippingAddress.name, "Grace Hopper");

  const after = await list(admin);
  assert.equal(after.body.data.users.length, 4);
});

test("on a database without delete-users.sql, a shopper with orders is not touched", async () => {
  // Old schema: orders.user_id is NOT NULL.
  checks.orders = (values) => "user_id" in values && values.user_id === null;

  const res = await remove(admin, shopper.id);
  assert.equal(res.status, 409);
  assert.match(res.body.message, /supabase\/delete-users\.sql/);

  assert.ok(db.users.some((u) => u.id === shopper.id), "account kept");
  assert.equal(db.orders[0].user_id, shopper.id);
  assert.equal(db.reviews.length, 2, "nothing deleted before the failing step");
  assert.equal(db.wishlist_items.length, 1);

  // Shoppers without orders can still be deleted.
  const other = await remove(admin, bystander.id);
  assert.equal(other.status, 200);
});
