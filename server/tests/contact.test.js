// Contact form: POST /api/v1/contact
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { db, resetDb, dropTable, createTable } from "./helpers/supabase-mock.js";
import { startApp, startFakeBrevo, brevoOn, brevoOff, waitFor, settle, visitor } from "./helpers/server.js";

let app;
let brevo;

const valid = {
  name: "Ada Lovelace",
  email: "Ada@Example.com",
  phone: "+1 (555) 123-4567",
  message: "Hello! Do you ship monstera plants to Canada?",
};

before(async () => {
  brevo = await startFakeBrevo();
  app = await startApp();
});
after(async () => {
  await app.close();
  await brevo.close();
});
// Emails go out after the reply; let them finish so they don't land in the
// next test.
afterEach(() => settle(150));
beforeEach(() => {
  resetDb();
  createTable("contact_messages");
  brevo.emails.length = 0;
  brevoOn(brevo);
  delete process.env.CONTACT_TO_EMAIL;
});

test("saves the message and emails the owner and the sender", async () => {
  process.env.CONTACT_TO_EMAIL = "owner@eagle-store.test";
  const res = await app.request("POST", "/api/v1/contact", valid, { headers: visitor() });

  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.match(res.body.message, /message has been sent/i);

  assert.equal(db.contact_messages.length, 1);
  const row = db.contact_messages[0];
  assert.equal(row.name, "Ada Lovelace");
  assert.equal(row.email, "ada@example.com", "email is stored lower-case");
  assert.equal(row.phone, "+1 (555) 123-4567");
  assert.equal(row.message, valid.message);

  await waitFor(() => brevo.emails.length === 2);
  const toOwner = brevo.emails.find((e) => e.body.to[0].email === "owner@eagle-store.test");
  const toSender = brevo.emails.find((e) => e.body.to[0].email === "ada@example.com");
  assert.ok(toOwner, "owner got a copy");
  assert.ok(toSender, "sender got an auto-reply");

  // Owner: Reply goes to the shopper, and the message is in the email.
  assert.deepEqual(toOwner.body.replyTo, { email: "ada@example.com", name: "Ada Lovelace" });
  assert.match(toOwner.body.subject, /Ada Lovelace/);
  assert.match(toOwner.body.htmlContent, /monstera plants to Canada/);
  assert.match(toOwner.body.htmlContent, /EAGLE STORE/, "uses the branded layout");
  assert.match(toOwner.body.textContent, /\+1 \(555\) 123-4567/);

  // Auto-reply: branded, and never repeats what was typed in the message.
  assert.match(toSender.body.subject, /We got your message/);
  assert.match(toSender.body.htmlContent, /Hi Ada,/);
  assert.doesNotMatch(toSender.body.htmlContent, /monstera/);
  assert.doesNotMatch(toSender.body.textContent, /monstera/);
});

test("sends the owner copy to MAIL_FROM_EMAIL when CONTACT_TO_EMAIL is not set", async () => {
  const res = await app.request("POST", "/api/v1/contact", valid, { headers: visitor() });
  assert.equal(res.status, 201);
  await waitFor(() => brevo.emails.length === 2);
  assert.ok(brevo.emails.some((e) => e.body.to[0].email === "store@eagle-store.test"));
});

test("phone is optional", async () => {
  const { phone, ...noPhone } = valid;
  const res = await app.request("POST", "/api/v1/contact", { ...noPhone, phone: "" }, { headers: visitor() });
  assert.equal(res.status, 201);
  assert.equal(db.contact_messages[0].phone, null);
});

test("escapes HTML typed into the form", async () => {
  const res = await app.request(
    "POST",
    "/api/v1/contact",
    { ...valid, name: "Eve <script>x</script>", message: "Look <img src=x onerror=alert(1)> here please" },
    { headers: visitor() }
  );
  assert.equal(res.status, 201);
  await waitFor(() => brevo.emails.length === 2);
  for (const email of brevo.emails) {
    assert.doesNotMatch(email.body.htmlContent, /<script>|<img src=x/);
  }
});

test("rejects missing or bad fields with a clear message", async () => {
  const cases = [
    [{ ...valid, name: "" }, /name/i, "name"],
    [{ ...valid, email: "not-an-email" }, /valid email/i, "email"],
    [{ ...valid, phone: "12" }, /7 and 15 digits/i, "phone"],
    [{ ...valid, phone: "call me" }, /digits/i, "phone"],
    [{ ...valid, message: "hi" }, /10 to 2,000/i, "message"],
    [{ ...valid, message: "x".repeat(2001) }, /10 to 2,000/i, "message"],
  ];
  for (const [body, pattern, field] of cases) {
    const res = await app.request("POST", "/api/v1/contact", body, { headers: visitor() });
    assert.equal(res.status, 422, `${field} should be rejected`);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, pattern);
    assert.ok(res.body.errors.some((e) => field in e), `errors names ${field}`);
  }
  assert.equal(db.contact_messages.length, 0);
});

test("spam trap: a filled-in hidden 'website' field looks fine but saves and sends nothing", async () => {
  const res = await app.request("POST", "/api/v1/contact", { ...valid, website: "http://spam.example" }, { headers: visitor() });
  assert.equal(res.status, 201);
  await settle();
  assert.equal(db.contact_messages.length, 0);
  assert.equal(brevo.emails.length, 0);
});

test("still saves the message when Brevo is not set up (emails are only logged)", async () => {
  brevoOff();
  const res = await app.request("POST", "/api/v1/contact", valid, { headers: visitor() });
  assert.equal(res.status, 201);
  assert.equal(db.contact_messages.length, 1);
  await settle();
  assert.equal(brevo.emails.length, 0);
});

test("still answers success when Brevo fails (the message is already saved)", async () => {
  brevo.failNext(2);
  const res = await app.request("POST", "/api/v1/contact", valid, { headers: visitor() });
  assert.equal(res.status, 201);
  assert.equal(db.contact_messages.length, 1);
});

test("explains when the contact_messages table has not been created yet", async () => {
  dropTable("contact_messages");
  const res = await app.request("POST", "/api/v1/contact", valid, { headers: visitor() });
  assert.equal(res.status, 503);
  assert.match(res.body.message, /not available right now/i);
});

test("rate limit: a 6th message from the same visitor within an hour is refused", async () => {
  const me = visitor();
  for (let i = 0; i < 5; i += 1) {
    const ok = await app.request("POST", "/api/v1/contact", valid, { headers: me });
    assert.equal(ok.status, 201);
  }
  const res = await app.request("POST", "/api/v1/contact", valid, { headers: me });
  assert.equal(res.status, 429);
  assert.match(res.body.message, /wait an hour/i);
  assert.equal(db.contact_messages.length, 5);
});
