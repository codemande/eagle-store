// Support chat widget: GET/POST /api/v1/contact/chat. One conversation (the
// shopper's latest), stored in the same tables as the Inbox.
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { db, resetDb, createTable, dropTable, missingColumns, checks } from "./helpers/supabase-mock.js";
import { startApp, startFakeBrevo, brevoOn, waitFor, settle, visitor } from "./helpers/server.js";

let app;
let brevo;
let admin, shopper, other, demo;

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

const cookieFor = (user) =>
  `accessToken=${jwt.sign({ _id: user.id, email: user.email }, process.env.ACCESS_TOKEN_SECRET, { expiresIn: "15m" })}`;
const as = (user) => ({ headers: { cookie: cookieFor(user), ...visitor() } });

const CHAT = "/api/v1/contact/chat";
const ADMIN = "/api/v1/contact/messages";
const say = (user, body) => app.request("POST", CHAT, { body }, as(user));
const chatOf = (user, read = false) => app.request("GET", read ? `${CHAT}?read=1` : CHAT, undefined, as(user));

before(async () => {
  brevo = await startFakeBrevo();
  app = await startApp();
});
after(async () => {
  await app.close();
  await brevo.close();
});
afterEach(() => settle(150));
beforeEach(() => {
  resetDb();
  createTable("contact_messages");
  createTable("contact_replies");
  brevo.emails.length = 0;
  brevoOn(brevo);
  process.env.CONTACT_TO_EMAIL = "owner@eagle-store.test";
  process.env.ENABLE_DEMO_ADMIN = "true";
  admin = addUser({ fullname: "Store Owner", role: "admin" });
  shopper = addUser({ fullname: "Grace Hopper", email: "grace@example.com" });
  other = addUser({ fullname: "Alan Turing" });
  demo = addUser({ fullname: "Demo Admin", role: "demo_admin", email: "demo-admin@eaglestore.example" });
});

test("chat needs a login", async () => {
  assert.equal((await app.request("GET", CHAT, undefined, { headers: visitor() })).status, 401);
  assert.equal((await app.request("POST", CHAT, { body: "Hi" }, { headers: visitor() })).status, 401);
});

test("an empty chat has no conversation", async () => {
  const res = await chatOf(shopper);
  assert.equal(res.status, 200);
  assert.equal(res.body.data.conversation, null);
  assert.equal(res.body.data.unread, 0);
  assert.equal(res.body.data.setupNeeded, false);
});

test("the first chat message starts a conversation in the admin inbox, emails only the store", async () => {
  const res = await say(shopper, "  Hi there  ");
  assert.equal(res.status, 201);
  assert.equal(res.body.data.started, true);
  assert.equal(res.body.data.conversation.message, "Hi there");
  assert.equal(db.contact_messages.length, 1);
  const row = db.contact_messages[0];
  assert.equal(row.user_id, shopper.id);
  assert.equal(row.name, "Grace Hopper");
  assert.equal(row.email, "grace@example.com");

  await waitFor(() => brevo.emails.length === 1);
  await settle(100);
  assert.equal(brevo.emails.length, 1, "no auto-reply to the shopper");
  const mail = brevo.emails[0].body;
  assert.equal(mail.to[0].email, "owner@eagle-store.test");
  assert.match(mail.subject, /chat/i);
  assert.equal(mail.replyTo.email, "grace@example.com");

  const inbox = await app.request("GET", ADMIN, undefined, as(admin));
  assert.equal(inbox.body.data.messages.length, 1);
  assert.equal(inbox.body.data.messages[0].hasAccount, true);
});

test("later messages join the latest conversation; store emails are grouped", async () => {
  await say(shopper, "Hello");
  await waitFor(() => brevo.emails.length === 1);
  const second = await say(shopper, "Is the snake plant pet friendly?");
  assert.equal(second.status, 201);
  assert.equal(second.body.data.started, false);
  assert.equal(db.contact_messages.length, 1);
  assert.equal(second.body.data.conversation.replies.length, 1);
  assert.equal(second.body.data.conversation.replies[0].from, "customer");
  await settle(150);
  assert.equal(brevo.emails.length, 1, "a quick follow-up sends no extra email");

  // After the store answers, the next shopper message notifies again.
  const id = db.contact_messages[0].id;
  await app.request("POST", `${ADMIN}/${id}/replies`, { body: "Yes, it's mildly toxic, keep it away from pets." }, as(admin));
  await waitFor(() => brevo.emails.length === 2);
  await say(shopper, "Thanks!");
  await waitFor(() => brevo.emails.length === 3);
  assert.equal(brevo.emails[2].body.to[0].email, "owner@eagle-store.test");
});

test("an old conversation notifies the store again after a quiet gap", async () => {
  await say(shopper, "Hello");
  await waitFor(() => brevo.emails.length === 1);
  db.contact_messages[0].created_at = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  await say(shopper, "Anyone there?");
  await waitFor(() => brevo.emails.length === 2);
});

test("store replies count as unread until the chat is opened with read=1", async () => {
  await say(shopper, "Hello");
  const id = db.contact_messages[0].id;
  await app.request("POST", `${ADMIN}/${id}/replies`, { body: "Hi Grace, how can we help?" }, as(admin));

  const closed = await chatOf(shopper);
  assert.equal(closed.body.data.unread, 1);
  assert.equal(closed.body.data.conversation.unreadReplies, 1);
  // Still unread: polling while closed must not mark anything read.
  assert.equal((await chatOf(shopper)).body.data.unread, 1);

  const open = await chatOf(shopper, true);
  assert.equal(open.body.data.unread, 0);
  assert.equal(open.body.data.conversation.unreadReplies, 0);
  assert.ok(open.body.data.conversation.replies[0].readAt);
});

test("the chat shows the most recently active conversation, and only the user's own", async () => {
  // Two conversations from the contact form; the older one has the newest reply.
  const older = { id: crypto.randomUUID(), name: "Grace Hopper", email: "grace@example.com", message: "Older question here", user_id: shopper.id, created_at: "2026-01-01T00:00:00.000Z" };
  const newer = { id: crypto.randomUUID(), name: "Grace Hopper", email: "grace@example.com", message: "Newer question here", user_id: shopper.id, created_at: "2026-02-01T00:00:00.000Z" };
  db.contact_messages.push(older, newer);
  db.contact_replies.push({ id: crypto.randomUUID(), message_id: older.id, author_role: "admin", body: "Late answer", created_at: "2026-03-01T00:00:00.000Z", read_at: null });

  const res = await chatOf(shopper);
  assert.equal(res.body.data.conversation._id, older.id);
  await say(shopper, "Following up");
  assert.equal(db.contact_replies.filter((r) => r.message_id === older.id).length, 2);

  const theirs = await chatOf(other);
  assert.equal(theirs.body.data.conversation, null);
});

test("validation: empty and too-long messages are refused", async () => {
  const empty = await say(shopper, "   ");
  assert.equal(empty.status, 422);
  const long = await say(shopper, "x".repeat(2001));
  assert.equal(long.status, 422);
  assert.equal(db.contact_messages.length, 0);
});

test("the demo admin can open the chat but never send", async () => {
  const read = await chatOf(demo);
  assert.equal(read.status, 200);
  const res = await say(demo, "Hello from the demo");
  assert.equal(res.status, 403);
  assert.equal(db.contact_messages.length, 0);
});

test("a database without the inbox update answers setupNeeded instead of failing", async () => {
  db.contact_messages.push({ id: crypto.randomUUID(), name: "Grace Hopper", email: "grace@example.com", message: "An earlier question", user_id: shopper.id, created_at: "2026-01-01T00:00:00.000Z" });
  dropTable("contact_replies");
  const res = await chatOf(shopper);
  assert.equal(res.status, 200);
  assert.equal(res.body.data.setupNeeded, true);
  assert.equal(res.body.data.conversation, null);
});

test("before support-chat.sql, a too-short first message gets a clear 422", async () => {
  checks.contact_messages = (v) => typeof v.message === "string" && v.message.length < 10;
  const res = await say(shopper, "Hi");
  assert.equal(res.status, 422);
  assert.match(res.body.message, /at least 10 characters/);
  const ok = await say(shopper, "Hello, I have a question");
  assert.equal(ok.status, 201);
});

test("before contact-inbox.sql (no user_id column) sending answers 503 with the setup hint", async () => {
  missingColumns.contact_messages = ["user_id"];
  const res = await say(shopper, "Hello there friend");
  assert.equal(res.status, 503);
  assert.match(res.body.message, /contact-inbox\.sql/);
  assert.equal(db.contact_messages.length, 0);
});
