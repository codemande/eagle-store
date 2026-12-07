// Products (admin-only writes) and reviews (one per shopper, verified purchase).
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { db, resetDb, createTable } from "./helpers/supabase-mock.js";
import { startApp, settle, visitor } from "./helpers/server.js";

let app;
let shopper, buyer, admin, fern;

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

const as = (user) => ({
  headers: {
    cookie: `accessToken=${jwt.sign({ _id: user.id, email: user.email }, process.env.ACCESS_TOKEN_SECRET, { expiresIn: "15m" })}`,
    ...visitor(),
  },
});
const anonymous = () => ({ headers: visitor() });

before(async () => {
  app = await startApp();
});
after(() => app.close());
afterEach(() => settle(50));
beforeEach(async () => {
  resetDb();
  for (const t of ["orders", "order_items", "reviews"]) createTable(t);
  shopper = await addUser({ email: "sam@example.com", fullname: "Sam Green" });
  buyer = await addUser({ email: "bea@example.com", fullname: "Bea Fern Lover" });
  admin = await addUser({ email: "owner@example.com", fullname: "Store Owner", role: "admin" });
  fern = { id: crypto.randomUUID(), name: "Boston Fern", slug: "boston-fern", description: "Leafy", price: 19.99, image: "", category: "indoor", stock: 0, is_featured: false, track_stock: false };
  db.products.push(fern);

  // Bea has a paid order with the fern in it.
  const order = { id: crypto.randomUUID(), user_id: buyer.id, status: "paid", subtotal: 19.99, shipping_fee: 0, total: 19.99, currency: "usd", shipping_address: {} };
  db.orders.push(order);
  db.order_items.push({ id: crypto.randomUUID(), order_id: order.id, product_id: fern.id, product_name: "Boston Fern", unit_price: 19.99, quantity: 1 });
});

const NEW_PLANT = { name: "Monstera", price: 35, description: "Big leaves", category: "indoor" };

test("product writes need a login (401) and an admin (403)", async () => {
  const writes = [
    ["POST", "/api/v1/products", NEW_PLANT],
    ["PUT", `/api/v1/products/${fern.id}`, { price: 1 }],
    ["PATCH", `/api/v1/products/${fern.id}`, { price: 1 }],
    ["DELETE", `/api/v1/products/${fern.id}`],
  ];
  for (const [method, path, body] of writes) {
    const anon = await app.request(method, path, body, anonymous());
    assert.equal(anon.status, 401, `${method} ${path} without login`);
    const user = await app.request(method, path, body, as(shopper));
    assert.equal(user.status, 403, `${method} ${path} as a shopper`);
  }
  assert.equal(db.products.length, 1);
  assert.equal(db.products[0].price, 19.99, "nothing changed");
});

test("anyone can browse products", async () => {
  const list = await app.request("GET", "/api/v1/products", undefined, anonymous());
  assert.equal(list.status, 200);
});

test("an admin can add, edit and delete a product", async () => {
  const created = await app.request("POST", "/api/v1/products", NEW_PLANT, as(admin));
  assert.equal(created.status, 201);
  assert.equal(db.products.length, 2);
  const id = db.products.find((p) => p.name === "Monstera").id;

  const edited = await app.request("PATCH", `/api/v1/products/${id}`, { price: 29.5 }, as(admin));
  assert.equal(edited.status, 200);
  assert.equal(db.products.find((p) => p.id === id).price, 29.5);

  const removed = await app.request("DELETE", `/api/v1/products/${id}`, undefined, as(admin));
  assert.equal(removed.status, 200);
  assert.equal(db.products.length, 1);
});

test("an admin still gets validation errors for a bad product", async () => {
  const res = await app.request("POST", "/api/v1/products", { name: "X", price: -5 }, as(admin));
  assert.equal(res.status, 422);
  assert.equal(db.products.length, 1);
});

test("writing a review needs a login", async () => {
  const res = await app.request("POST", "/api/v1/reviews", { productId: fern.id, rating: 5, body: "Lovely" }, anonymous());
  assert.equal(res.status, 401);
});

test("reviews are marked verified only for people who bought the plant", async () => {
  const fromBuyer = await app.request("POST", "/api/v1/reviews", { productId: fern.id, rating: 5, body: "Arrived healthy and green." }, as(buyer));
  assert.equal(fromBuyer.status, 201);
  assert.equal(fromBuyer.body.data.verifiedPurchase, true);
  assert.equal(fromBuyer.body.data.author, "Bea L.", "only first name and initial are shown");

  const fromShopper = await app.request("POST", "/api/v1/reviews", { productId: fern.id, rating: 3, body: "Saw it at a friend's." }, as(shopper));
  assert.equal(fromShopper.status, 201);
  assert.equal(fromShopper.body.data.verifiedPurchase, false);

  const list = await app.request("GET", `/api/v1/reviews?productId=${fern.id}`, undefined, anonymous());
  assert.equal(list.status, 200);
  assert.equal(list.body.data.reviews.length, 2);
  assert.ok(!JSON.stringify(list.body.data).includes(buyer.id), "user ids are never sent");
});

test("reviews must have a 1-5 rating, some text and a real product", async () => {
  const cases = [
    { productId: fern.id, rating: 0, body: "Fine plant" },
    { productId: fern.id, rating: 6, body: "Fine plant" },
    { productId: fern.id, rating: 4, body: "ok" },
    { productId: "not-a-uuid", rating: 4, body: "Fine plant" },
  ];
  for (const body of cases) {
    const res = await app.request("POST", "/api/v1/reviews", body, as(shopper));
    assert.equal(res.status, 422, JSON.stringify(body));
  }
  const missing = await app.request("POST", "/api/v1/reviews", { productId: crypto.randomUUID(), rating: 4, body: "Fine plant" }, as(shopper));
  assert.equal(missing.status, 404);
  assert.equal(db.reviews.length, 0);
});

test("only the author can edit a review; the author or an admin can delete it", async () => {
  const created = await app.request("POST", "/api/v1/reviews", { productId: fern.id, rating: 4, body: "Pretty good fern." }, as(buyer));
  const id = created.body.data._id;

  const hijack = await app.request("PATCH", `/api/v1/reviews/${id}`, { rating: 1 }, as(shopper));
  assert.equal(hijack.status, 404);
  const ownEdit = await app.request("PATCH", `/api/v1/reviews/${id}`, { rating: 5 }, as(buyer));
  assert.equal(ownEdit.status, 200);
  assert.equal(ownEdit.body.data.rating, 5);

  const notYours = await app.request("DELETE", `/api/v1/reviews/${id}`, undefined, as(shopper));
  assert.equal(notYours.status, 404);
  assert.equal(db.reviews.length, 1);

  const byAdmin = await app.request("DELETE", `/api/v1/reviews/${id}`, undefined, as(admin));
  assert.equal(byAdmin.status, 200);
  assert.equal(db.reviews.length, 0);
});
