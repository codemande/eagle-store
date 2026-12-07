// Admin inbox for contact form messages: /api/v1/contact/messages
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { db, supabase, resetDb, createTable, dropTable } from "./helpers/supabase-mock.js";
import { startApp, startFakeBrevo, brevoOn, waitFor, settle, visitor } from "./helpers/server.js";

let app;
let brevo;
let admin, shopper, demo;

const addUser = (fields) => {
  const row = {
    id: crypto.randomUUID(),
    fullname: "Someone",
    email: `${crypto.randomUUID()}@example.com`,
    phone: `+1555${Math.floor(Math.random() * 1e7)}`,
    password_hash: "x",
    role: "user",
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

let clock = Date.parse("2026-12-01T10:00:00Z");
const addMessage = (fields = {}) => {
  clock += 60_000;
  const row = {
    id: crypto.randomUUID(),
    name: "Ada Lovelace",
    email: "ada@example.com",
    phone: "+1 555 123 4567",
    message: "Do you ship monstera plants to Canada?",
    created_at: new Date(clock).toISOString(),
    read_at: null,
    archived_at: null,
    ...fields,
  };
  db.contact_messages.push(row);
  return row;
};

const URL = "/api/v1/contact/messages";

before(async () => {
  brevo = await startFakeBrevo();
  app = await startApp();
});
after(async () => {
  await app.close();
  await brevo.close();
});
afterEach(() => settle(100));
beforeEach(() => {
  resetDb();
  createTable("contact_messages");
  createTable("contact_replies");
  brevo.emails.length = 0;
  brevoOn(brevo);
  process.env.ENABLE_DEMO_ADMIN = "true";
  admin = addUser({ fullname: "Store Owner", role: "admin" });
  shopper = addUser({ fullname: "Grace Hopper" });
  demo = addUser({ fullname: "Demo Admin", role: "demo_admin", email: "demo-admin@eaglestore.example" });
});

test("only admins can open the inbox", async () => {
  assert.equal((await app.request("GET", URL, undefined, { headers: visitor() })).status, 401);
  assert.equal((await app.request("GET", URL, undefined, as(shopper))).status, 403);
  assert.equal((await app.request("GET", `${URL}/unread-count`, undefined, as(shopper))).status, 403);
  const m = addMessage();
  assert.equal((await app.request("PATCH", `${URL}/${m.id}`, { read: true }, as(shopper))).status, 403);
  assert.equal((await app.request("DELETE", `${URL}/${m.id}`, undefined, as(shopper))).status, 403);
  assert.equal(db.contact_messages.length, 1);
});

test("lists newest first with counts per view and pagination", async () => {
  for (let i = 0; i < 23; i += 1) addMessage({ name: `Sender ${i}` });
  const read = addMessage({ name: "Already Read", read_at: new Date().toISOString() });
  addMessage({ name: "Old Archived", archived_at: new Date().toISOString(), read_at: new Date().toISOString() });

  const res = await app.request("GET", URL, undefined, as(admin));
  assert.equal(res.status, 200);
  const data = res.body.data;
  assert.equal(data.setupNeeded, false);
  assert.equal(data.view, "inbox");
  assert.deepEqual(data.counts, { inbox: 24, unread: 23, archived: 1 });
  assert.equal(data.total, 24);
  assert.equal(data.totalPages, 2);
  assert.equal(data.messages.length, 20);
  assert.equal(data.messages[0]._id, read.id, "newest first");
  assert.deepEqual(Object.keys(data.messages[0]).sort(), [
    "_id", "archivedAt", "createdAt", "email", "hasAccount", "lastReplyAt", "lastReplyFrom", "message", "name", "phone", "readAt", "replyCount",
  ]);

  const page2 = await app.request("GET", `${URL}?page=2`, undefined, as(admin));
  assert.equal(page2.body.data.messages.length, 4);
  assert.equal(page2.body.data.page, 2);

  const unread = await app.request("GET", `${URL}?view=unread`, undefined, as(admin));
  assert.equal(unread.body.data.total, 23);
  assert.ok(unread.body.data.messages.every((m) => m.readAt === null));

  const readView = await app.request("GET", `${URL}?view=read`, undefined, as(admin));
  assert.deepEqual(readView.body.data.messages.map((m) => m.name), ["Already Read"]);

  const archived = await app.request("GET", `${URL}?view=archived`, undefined, as(admin));
  assert.deepEqual(archived.body.data.messages.map((m) => m.name), ["Old Archived"]);
});

test("searches name, email and message text, and rejects bad input", async () => {
  addMessage({ name: "Ada Lovelace", email: "ada@example.com", message: "Question about a fiddle leaf fig" });
  addMessage({ name: "Alan Turing", email: "alan@bletchley.test", message: "Do you deliver on weekends?" });

  const byName = await app.request("GET", `${URL}?search=turing`, undefined, as(admin));
  assert.deepEqual(byName.body.data.messages.map((m) => m.name), ["Alan Turing"]);
  const byEmail = await app.request("GET", `${URL}?search=${encodeURIComponent("ada@example.com")}`, undefined, as(admin));
  assert.deepEqual(byEmail.body.data.messages.map((m) => m.name), ["Ada Lovelace"]);
  const byText = await app.request("GET", `${URL}?search=${encodeURIComponent("fiddle leaf")}`, undefined, as(admin));
  assert.deepEqual(byText.body.data.messages.map((m) => m.name), ["Ada Lovelace"]);
  // Filter syntax characters are stripped, not passed to the database.
  const odd = await app.request("GET", `${URL}?search=${encodeURIComponent('weekends),id.eq.("x')}`, undefined, as(admin));
  assert.equal(odd.status, 200);

  assert.equal((await app.request("GET", `${URL}?view=spam`, undefined, as(admin))).status, 422);
  assert.equal((await app.request("GET", `${URL}?page=0`, undefined, as(admin))).status, 422);
  assert.equal((await app.request("GET", `${URL}/not-a-uuid`, undefined, as(admin))).status, 422);
  assert.equal((await app.request("GET", `${URL}/${crypto.randomUUID()}`, undefined, as(admin))).status, 404);
});

test("opening a message marks it read; it can be marked unread, archived and restored", async () => {
  const m = addMessage();

  const count = async () => (await app.request("GET", `${URL}/unread-count`, undefined, as(admin))).body.data.unread;
  assert.equal(await count(), 1);

  const opened = await app.request("GET", `${URL}/${m.id}`, undefined, as(admin));
  assert.equal(opened.status, 200);
  assert.ok(opened.body.data.readAt);
  assert.equal(opened.body.data.message, m.message);
  assert.equal(await count(), 0);

  const unread = await app.request("PATCH", `${URL}/${m.id}`, { read: false }, as(admin));
  assert.equal(unread.status, 200);
  assert.equal(unread.body.data.readAt, null);
  assert.equal(unread.body.message, "Marked as unread");
  assert.equal(await count(), 1);

  const archived = await app.request("PATCH", `${URL}/${m.id}`, { archived: true }, as(admin));
  assert.ok(archived.body.data.archivedAt);
  assert.ok(archived.body.data.readAt, "archiving marks it read");
  assert.equal(await count(), 0);

  const restored = await app.request("PATCH", `${URL}/${m.id}`, { archived: false }, as(admin));
  assert.equal(restored.body.data.archivedAt, null);
  assert.equal(restored.body.message, "Message moved back to the inbox");

  assert.equal((await app.request("PATCH", `${URL}/${m.id}`, {}, as(admin))).status, 422);
  assert.equal((await app.request("PATCH", `${URL}/${m.id}`, { read: "maybe" }, as(admin))).status, 422);
  assert.equal((await app.request("PATCH", `${URL}/${crypto.randomUUID()}`, { read: true }, as(admin))).status, 404);
});

test("admin can delete a message", async () => {
  const m = addMessage();
  const keep = addMessage();
  const res = await app.request("DELETE", `${URL}/${m.id}`, undefined, as(admin));
  assert.equal(res.status, 200);
  assert.deepEqual(db.contact_messages.map((r) => r.id), [keep.id]);
  assert.equal((await app.request("DELETE", `${URL}/${m.id}`, undefined, as(admin))).status, 404);
});

test("demo admin sees masked messages, can't search, and can't change anything", async () => {
  const m = addMessage({ name: "Grace Brewster Hopper", email: "grace@navy.test", phone: "+1 202 555 0147", message: "Private question about my order" });

  const list = await app.request("GET", `${URL}?search=nothing-matches`, undefined, as(demo));
  assert.equal(list.status, 200);
  const shown = list.body.data.messages[0];
  assert.ok(shown, "search is ignored in demo mode");
  assert.equal(shown.name, "Grace H.");
  assert.equal(shown.email, "g•••@•••.test");
  assert.equal(shown.phone, "•••• 47");
  assert.doesNotMatch(JSON.stringify(list.body), /Private question|grace@navy|0147/);

  const one = await app.request("GET", `${URL}/${m.id}`, undefined, as(demo));
  assert.equal(one.status, 200);
  assert.doesNotMatch(JSON.stringify(one.body), /Private question|grace@navy/);
  assert.equal(db.contact_messages[0].read_at, null, "opening in demo mode doesn't mark it read");

  for (const [method, body] of [["PATCH", { read: true }], ["DELETE", undefined]]) {
    const res = await app.request(method, `${URL}/${m.id}`, body, as(demo));
    assert.equal(res.status, 403);
    assert.equal(res.body.code, "DEMO_READ_ONLY");
  }
  assert.equal(db.contact_messages.length, 1);
});

test("a database without the inbox columns gets a setup hint, not a crash", async () => {
  addMessage();
  // Answer every contact_messages query the way PostgREST does when a filter
  // names a column that doesn't exist yet.
  const realFrom = supabase.from;
  supabase.from = (table) => {
    const q = realFrom(table);
    if (table === "contact_messages") {
      q.run = () => ({ data: null, error: { code: "42703", message: "column contact_messages.archived_at does not exist" } });
    }
    return q;
  };
  try {
    const list = await app.request("GET", URL, undefined, as(admin));
    assert.equal(list.status, 200);
    assert.equal(list.body.data.setupNeeded, true);
    assert.match(list.body.message, /contact-inbox\.sql/);

    const count = await app.request("GET", `${URL}/unread-count`, undefined, as(admin));
    assert.deepEqual(count.body.data, { unread: 0, setupNeeded: true });
  } finally {
    supabase.from = realFrom;
  }

  dropTable("contact_messages");
  const noTable = await app.request("GET", URL, undefined, as(admin));
  assert.equal(noTable.body.data.setupNeeded, true);
});

test("the owner's email links to the message in the admin inbox", async () => {
  process.env.CONTACT_TO_EMAIL = "owner@eagle-store.test";
  const res = await app.request(
    "POST",
    "/api/v1/contact",
    { name: "Ada Lovelace", email: "ada@example.com", message: "Hello! Do you ship to Canada?" },
    { headers: visitor() }
  );
  assert.equal(res.status, 201);
  const owner = await waitFor(() => brevo.emails.find((e) => e.body.to?.[0]?.email === "owner@eagle-store.test"));
  const link = `https://eagle-store.test/admin/inbox?open=${res.body.data.id}`;
  assert.ok(owner.body.htmlContent.includes(link));
  assert.ok(owner.body.textContent.includes(link));
  delete process.env.CONTACT_TO_EMAIL;
});
