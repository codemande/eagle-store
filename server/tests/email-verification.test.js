// Sign-up verification email:
//   POST /api/v1/auth/register                     (sends the email after replying)
//   GET  /api/v1/auth/verify-email/:token          (what the /verify-email page calls)
//   POST /api/v1/auth/resend-email-verification    (logged in, not yet verified)
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { db, resetDb } from "./helpers/supabase-mock.js";
import { startApp, startFakeBrevo, brevoOn, brevoOff, waitFor, settle, visitor } from "./helpers/server.js";

let app;
let brevo;
const sha256 = (v) => crypto.createHash("sha256").update(v).digest("hex");

let phoneCount = 0;
const signUp = (overrides = {}) => {
  phoneCount += 1;
  return app.request(
    "POST",
    "/api/v1/auth/register",
    {
      fullname: "Jo Green",
      email: "jo@example.com",
      phone: `+1555000${String(phoneCount).padStart(4, "0")}`,
      password: "password-123",
      ...overrides,
    },
    { headers: visitor() }
  );
};

const tokenFrom = (mail) => {
  const match = mail.body.textContent.match(/verify-email\/([a-f0-9]{40})/);
  assert.ok(match, "email contains a verification link");
  return match[1];
};

const cookieHeader = (res) =>
  (res.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");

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
  brevo.emails.length = 0;
  brevoOn(brevo);
});

test("sign-up sends a branded verification email through Brevo, storing only a hash", async () => {
  const res = await signUp();
  assert.equal(res.status, 201);
  assert.equal(res.body.data.user.email, "jo@example.com");
  assert.equal(res.body.data.user.emailVerificationToken, undefined, "token never sent to the client");

  const mail = await waitFor(() => brevo.emails[0]);
  assert.equal(mail.body.to[0].email, "jo@example.com");
  assert.match(mail.body.subject, /Verify your email for Eagle Store/);
  assert.match(mail.body.htmlContent, /EAGLE STORE/);
  assert.match(mail.body.htmlContent, /expires in <strong>24 hours/);
  assert.deepEqual(mail.body.tags, ["email-verification"]);

  const token = tokenFrom(mail);
  assert.ok(
    mail.body.htmlContent.includes(`https://eagle-store.test/verify-email/${token}`),
    "link points at the client's verify page (SITE_URL), not the API"
  );

  const row = db.users.find((u) => u.email === "jo@example.com");
  assert.equal(row.email_verification_token, sha256(token), "only the hash is stored");
  assert.equal(row.is_email_verified, false);
  const hoursLeft = (new Date(row.email_verification_expiry) - Date.now()) / 3600000;
  assert.ok(hoursLeft > 23.9 && hoursLeft <= 24, `expires in ~24 hours (got ${hoursLeft})`);
});

test("the link verifies the email once", async () => {
  await signUp();
  const token = tokenFrom(await waitFor(() => brevo.emails[0]));

  const ok = await app.request("GET", `/api/v1/auth/verify-email/${token}`, undefined, { headers: visitor() });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.isEmailVerified, true);

  const row = db.users.find((u) => u.email === "jo@example.com");
  assert.equal(row.is_email_verified, true);
  assert.equal(row.email_verification_token, null);

  const again = await app.request("GET", `/api/v1/auth/verify-email/${token}`, undefined, { headers: visitor() });
  assert.equal(again.status, 400);
});

test("a wrong or expired link is refused", async () => {
  await signUp();
  const token = tokenFrom(await waitFor(() => brevo.emails[0]));

  const wrong = await app.request("GET", `/api/v1/auth/verify-email/${"0".repeat(40)}`, undefined, { headers: visitor() });
  assert.equal(wrong.status, 400);

  const row = db.users.find((u) => u.email === "jo@example.com");
  row.email_verification_expiry = new Date(Date.now() - 1000).toISOString();
  const expired = await app.request("GET", `/api/v1/auth/verify-email/${token}`, undefined, { headers: visitor() });
  assert.equal(expired.status, 400);
  assert.equal(row.is_email_verified, false);
});

test("sign-up still succeeds when Brevo is down or not set up", async () => {
  brevo.failNext(1);
  const down = await signUp();
  assert.equal(down.status, 201);
  await settle(200);

  brevoOff();
  const off = await signUp({ email: "sam@example.com" });
  assert.equal(off.status, 201);
  await settle(100);
  assert.equal(brevo.emails.length, 0, "nothing reached Brevo");
  assert.equal(db.users.length, 2, "both accounts were created");
});

test("sign-up does not wait for the email to be sent", async () => {
  // Brevo that never answers: the 10 s send timeout must not delay sign-up.
  const http = await import("node:http");
  const hang = http.createServer(() => {});
  await new Promise((r) => hang.listen(0, "127.0.0.1", r));
  process.env.BREVO_API_URL = `http://127.0.0.1:${hang.address().port}/v3/smtp/email`;
  try {
    const started = Date.now();
    const res = await signUp();
    assert.equal(res.status, 201);
    assert.ok(Date.now() - started < 2000, `answered in ${Date.now() - started} ms`);
  } finally {
    hang.closeAllConnections?.();
    await new Promise((r) => hang.close(r));
  }
});

test("a logged-in shopper can ask for a new link, which replaces the old one", async () => {
  await signUp();
  const first = tokenFrom(await waitFor(() => brevo.emails[0]));

  const login = await app.request(
    "POST",
    "/api/v1/auth/login",
    { email: "jo@example.com", password: "password-123" },
    { headers: visitor() }
  );
  assert.equal(login.status, 200);
  assert.equal(login.body.data.user.isEmailVerified, false);

  const resend = await app.request("POST", "/api/v1/auth/resend-email-verification", {}, {
    headers: { ...visitor(), cookie: cookieHeader(login) },
  });
  assert.equal(resend.status, 200);
  const second = tokenFrom(await waitFor(() => brevo.emails[1]));
  assert.notEqual(second, first);

  const old = await app.request("GET", `/api/v1/auth/verify-email/${first}`, undefined, { headers: visitor() });
  assert.equal(old.status, 400, "the earlier link stops working");
  const ok = await app.request("GET", `/api/v1/auth/verify-email/${second}`, undefined, { headers: visitor() });
  assert.equal(ok.status, 200);

  const done = await app.request("POST", "/api/v1/auth/resend-email-verification", {}, {
    headers: { ...visitor(), cookie: cookieHeader(login) },
  });
  assert.equal(done.status, 409, "already verified");
});

test("without Brevo in development the link is printed to the server log", async () => {
  brevoOff();
  const logged = [];
  const original = console.log;
  console.log = (...args) => { logged.push(args.join(" ")); };
  try {
    await signUp();
    await settle(100);
  } finally {
    console.log = original;
  }
  assert.ok(
    logged.some((line) => /verification link for jo@example\.com.*https:\/\/eagle-store\.test\/verify-email\/[a-f0-9]{40}/.test(line)),
    "link logged"
  );
});
