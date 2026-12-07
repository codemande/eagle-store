// Conversations: the store replies from the admin inbox, the shopper reads and
// answers from their own Inbox (/api/v1/contact/my-messages).
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { db, resetDb, createTable, dropTable } from "./helpers/supabase-mock.js";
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

const FORM = { name: "Grace Hopper", email: "grace@example.com", message: "Is the snake plant pet friendly?" };
const MINE = "/api/v1/contact/my-messages";
const ADMIN = "/api/v1/contact/messages";

const sendAs = (user) => app.request("POST", "/api/v1/contact", FORM, user ? as(user) : { headers: visitor() });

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

test("a logged-in sender's message is linked to their account; a guest's is not", async () => {
  const mine = await sendAs(shopper);
  assert.equal(mine.status, 201);
  assert.equal(mine.body.data.inInbox, true);
  const guest = await sendAs(null);
  assert.equal(guest.body.data.inInbox, false);
  // A bad cookie is just "not logged in", never an error.
  const bad = await app.request("POST", "/api/v1/contact", FORM, { headers: { cookie: "accessToken=nope", ...visitor() } });
  assert.equal(bad.status, 201);
  // The demo admin's messages are never linked.
  const fromDemo = await sendAs(demo);
  assert.equal(fromDemo.body.data.inInbox, false);

  assert.deepEqual(db.contact_messages.map((m) => m.user_id ?? null), [shopper.id, null, null, null]);

  const list = await app.request("GET", MINE, undefined, as(shopper));
  assert.equal(list.status, 200);
  assert.equal(list.body.data.messages.length, 1);
  assert.equal(list.body.data.messages[0].message, FORM.message);
  assert.equal((await app.request("GET", MINE, undefined, as(other))).body.data.messages.length, 0);
  assert.equal((await app.request("GET", MINE, undefined, { headers: visitor() })).status, 401);
});

test("admin reply: emailed to the sender and shown in their Inbox as unread", async () => {
  const sent = await sendAs(shopper);
  const id = sent.body.data.id;
  await settle(150);
  brevo.emails.length = 0;

  const reply = await app.request("POST", `${ADMIN}/${id}/replies`, { body: "  Yes, it is safe for cats and dogs.  " }, as(admin));
  assert.equal(reply.status, 201);
  assert.match(reply.body.message, /shown in their Inbox/);
  assert.equal(reply.body.data.replies.length, 1);
  assert.equal(reply.body.data.replies[0].from, "store");
  assert.equal(reply.body.data.replies[0].body, "Yes, it is safe for cats and dogs.");
  assert.ok(reply.body.data.readAt, "replying marks it read");

  const email = await waitFor(() => brevo.emails.find((e) => e.body.to?.[0]?.email === "grace@example.com"));
  assert.match(email.body.subject, /^Re: your message to/);
  assert.ok(email.body.htmlContent.includes("Yes, it is safe for cats and dogs."));
  assert.ok(email.body.htmlContent.includes(`https://eagle-store.test/messages?open=${id}`));
  assert.equal(email.body.replyTo?.email, "owner@eagle-store.test");

  const count = async () => (await app.request("GET", `${MINE}/unread-count`, undefined, as(shopper))).body.data.unread;
  assert.equal(await count(), 1);

  const list = await app.request("GET", MINE, undefined, as(shopper));
  assert.equal(list.body.data.messages[0].unreadReplies, 1);
  assert.ok(list.body.data.messages[0].seenAt);

  const opened = await app.request("GET", `${MINE}/${id}`, undefined, as(shopper));
  assert.equal(opened.status, 200);
  assert.equal(opened.body.data.unreadReplies, 0);
  assert.equal(await count(), 0);
});

test("a guest's message can be answered too (by email only)", async () => {
  const sent = await sendAs(null);
  await settle(150);
  brevo.emails.length = 0;
  const reply = await app.request("POST", `${ADMIN}/${sent.body.data.id}/replies`, { body: "Thanks for asking!" }, as(admin));
  assert.equal(reply.status, 201);
  assert.equal(reply.body.message, "Reply sent: emailed to them");
  const email = await waitFor(() => brevo.emails.find((e) => e.body.to?.[0]?.email === "grace@example.com"));
  assert.ok(!email.body.htmlContent.includes("/messages?open="));
});

test("shopper reply: back in the admin inbox as unread, owner is notified", async () => {
  const id = (await sendAs(shopper)).body.data.id;
  await app.request("POST", `${ADMIN}/${id}/replies`, { body: "Yes it is." }, as(admin));
  await app.request("PATCH", `${ADMIN}/${id}`, { archived: true }, as(admin));
  await settle(150);
  brevo.emails.length = 0;

  const answer = await app.request("POST", `${MINE}/${id}/replies`, { body: "Great, thank you! Do you ship on Saturdays?" }, as(shopper));
  assert.equal(answer.status, 201);
  assert.deepEqual(answer.body.data.replies.map((r) => r.from), ["store", "customer"]);

  const row = db.contact_messages.find((m) => m.id === id);
  assert.equal(row.read_at, null);
  assert.equal(row.archived_at, null);
  const unread = await app.request("GET", `${ADMIN}/unread-count`, undefined, as(admin));
  assert.equal(unread.body.data.unread, 1);

  const notice = await waitFor(() => brevo.emails.find((e) => e.body.to?.[0]?.email === "owner@eagle-store.test"));
  assert.match(notice.body.subject, /New reply from Grace Hopper/);
  assert.equal(notice.body.replyTo?.email, "grace@example.com");
  assert.ok(notice.body.htmlContent.includes(`/admin/inbox?open=${id}`));

  const list = await app.request("GET", ADMIN, undefined, as(admin));
  assert.equal(list.body.data.messages[0].lastReplyFrom, "customer");
  assert.equal(list.body.data.messages[0].replyCount, 2);

  const opened = await app.request("GET", `${ADMIN}/${id}`, undefined, as(admin));
  assert.ok(opened.body.data.readAt);
  assert.ok(opened.body.data.replies.filter((r) => r.from === "customer").every((r) => r.readAt), "opening marks the shopper's reply read");
});

test("shoppers only reach their own conversations", async () => {
  const id = (await sendAs(shopper)).body.data.id;
  assert.equal((await app.request("GET", `${MINE}/${id}`, undefined, as(other))).status, 404);
  assert.equal((await app.request("POST", `${MINE}/${id}/replies`, { body: "Hijack" }, as(other))).status, 404);
  assert.equal((await app.request("POST", `${MINE}/${id}/replies`, { body: "Hi" }, { headers: visitor() })).status, 401);
  assert.equal((await app.request("POST", `${ADMIN}/${id}/replies`, { body: "Hi" }, as(shopper))).status, 403);
  assert.equal(db.contact_replies.length, 0);

  assert.equal((await app.request("POST", `${MINE}/${id}/replies`, { body: "   " }, as(shopper))).status, 422);
  assert.equal((await app.request("POST", `${ADMIN}/${id}/replies`, { body: "x".repeat(2001) }, as(admin))).status, 422);
  assert.equal((await app.request("POST", `${ADMIN}/${crypto.randomUUID()}/replies`, { body: "Hi" }, as(admin))).status, 404);
});

test("demo admin can't reply and sees reply text hidden", async () => {
  const id = (await sendAs(shopper)).body.data.id;
  await app.request("POST", `${ADMIN}/${id}/replies`, { body: "A private answer" }, as(admin));

  const res = await app.request("POST", `${ADMIN}/${id}/replies`, { body: "Hello" }, as(demo));
  assert.equal(res.status, 403);
  assert.equal(res.body.code, "DEMO_READ_ONLY");

  const thread = await app.request("GET", `${ADMIN}/${id}`, undefined, as(demo));
  assert.equal(thread.status, 200);
  assert.doesNotMatch(JSON.stringify(thread.body), /A private answer|pet friendly/);
});

test("before the database update the shopper Inbox is just empty", async () => {
  await sendAs(shopper);
  dropTable("contact_replies");
  const list = await app.request("GET", MINE, undefined, as(shopper));
  assert.equal(list.status, 200);
  assert.equal(list.body.data.setupNeeded, true);
  assert.deepEqual(list.body.data.messages, []);
  const count = await app.request("GET", `${MINE}/unread-count`, undefined, as(shopper));
  assert.equal(count.body.data.unread, 0);
});
