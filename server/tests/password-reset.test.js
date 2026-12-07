// Forgot / reset password:
//   POST /api/v1/auth/forgot-password            { email }
//   GET  /api/v1/auth/reset-password/:token      (is the link still good?)
//   POST /api/v1/auth/reset-password/:token      { newPassword }
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import bcrypt from "bcrypt";
import { db, resetDb } from "./helpers/supabase-mock.js";
import { startApp, startFakeBrevo, brevoOn, brevoOff, waitFor, settle, visitor } from "./helpers/server.js";

let app;
let brevo;
const sha256 = (v) => crypto.createHash("sha256").update(v).digest("hex");

const addUser = async (email = "jo@example.com", password = "old-password-1") => {
  const row = {
    id: crypto.randomUUID(),
    email,
    fullname: "Jo Green",
    phone: `+1555${Math.floor(Math.random() * 1e7)}`,
    password_hash: await bcrypt.hash(password, 4),
    role: "user",
    refresh_token: "some-refresh-token",
    forgot_password_token: null,
    forgot_password_expiry: null,
  };
  db.users.push(row);
  return row;
};

// Asks for a reset link and returns the token from the email.
const requestLink = async (email = "jo@example.com") => {
  const before = brevo.emails.length;
  const res = await app.request("POST", "/api/v1/auth/forgot-password", { email }, { headers: visitor() });
  assert.equal(res.status, 200);
  const mail = await waitFor(() => brevo.emails.length > before && brevo.emails[brevo.emails.length - 1]);
  const match = mail.body.textContent.match(/reset-password\/([a-f0-9]{40})/);
  assert.ok(match, "email contains a reset link");
  return { token: match[1], mail };
};

const login = (email, password) =>
  app.request("POST", "/api/v1/auth/login", { email, password }, { headers: visitor() });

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
  brevo.emails.length = 0;
  brevoOn(brevo);
});

test("sends a branded reset email through Brevo, storing only a hash of the token", async () => {
  const user = await addUser();
  const { token, mail } = await requestLink();

  assert.equal(mail.body.to[0].email, "jo@example.com");
  assert.match(mail.body.subject, /Reset your Eagle Store password/);
  assert.match(mail.body.htmlContent, /EAGLE STORE/);
  assert.match(mail.body.htmlContent, /expires in <strong>20 minutes/);
  assert.ok(
    mail.body.htmlContent.includes(`https://eagle-store.test/reset-password/${token}`),
    "link points at the client's reset page (SITE_URL)"
  );
  assert.deepEqual(mail.body.tags, ["password-reset"]);

  const row = db.users.find((u) => u.id === user.id);
  assert.equal(row.forgot_password_token, sha256(token), "only the hash is stored");
  assert.notEqual(row.forgot_password_token, token);
  const minutesLeft = (new Date(row.forgot_password_expiry) - Date.now()) / 60000;
  assert.ok(minutesLeft > 19 && minutesLeft <= 20, `expires in ~20 minutes (got ${minutesLeft})`);
});

test("FORGOT_PASSWORD_REDIRECT_URL still overrides the link address", async () => {
  await addUser();
  process.env.FORGOT_PASSWORD_REDIRECT_URL = "http://localhost:5173/reset-password/";
  try {
    const { token, mail } = await requestLink();
    assert.ok(mail.body.textContent.includes(`http://localhost:5173/reset-password/${token}`));
  } finally {
    delete process.env.FORGOT_PASSWORD_REDIRECT_URL;
  }
});

test("answers exactly the same whether or not the email has an account", async () => {
  await addUser();
  const known = await app.request("POST", "/api/v1/auth/forgot-password", { email: "jo@example.com" }, { headers: visitor() });
  const unknown = await app.request("POST", "/api/v1/auth/forgot-password", { email: "nobody@example.com" }, { headers: visitor() });
  assert.equal(known.status, 200);
  assert.equal(unknown.status, 200);
  assert.deepEqual(known.body, unknown.body);
  await waitFor(() => brevo.emails.length === 1);
  await settle();
  assert.equal(brevo.emails.length, 1, "only the real account gets an email");
});

test("email lookup ignores case and spaces", async () => {
  await addUser();
  const res = await app.request("POST", "/api/v1/auth/forgot-password", { email: "  JO@Example.com " }, { headers: visitor() });
  assert.equal(res.status, 200);
  await waitFor(() => brevo.emails.length === 1);
});

test("rejects a missing or invalid email", async () => {
  for (const email of ["", "nope", undefined]) {
    const res = await app.request("POST", "/api/v1/auth/forgot-password", { email }, { headers: visitor() });
    assert.equal(res.status, 422);
    assert.match(res.body.message, /email/i);
  }
});

test("resets the password with a valid link, then the link stops working", async () => {
  const user = await addUser();
  const { token } = await requestLink();

  const check = await app.request("GET", `/api/v1/auth/reset-password/${token}`, undefined, { headers: visitor() });
  assert.equal(check.status, 200);
  assert.equal(check.body.data.valid, true);

  const res = await app.request("POST", `/api/v1/auth/reset-password/${token}`, { newPassword: "brand-new-pass" }, { headers: visitor() });
  assert.equal(res.status, 200);
  assert.match(res.body.message, /password has been reset/i);

  const row = db.users.find((u) => u.id === user.id);
  assert.equal(row.forgot_password_token, null, "token cleared");
  assert.equal(row.forgot_password_expiry, null);
  assert.equal(row.refresh_token, null, "every device logged out");

  assert.equal((await login("jo@example.com", "brand-new-pass")).status, 200, "new password works");
  assert.equal((await login("jo@example.com", "old-password-1")).status, 401, "old password does not");

  // Single use.
  const again = await app.request("POST", `/api/v1/auth/reset-password/${token}`, { newPassword: "another-pass-9" }, { headers: visitor() });
  assert.equal(again.status, 400);
  assert.match(again.body.message, /invalid or has expired/i);
  const recheck = await app.request("GET", `/api/v1/auth/reset-password/${token}`, undefined, { headers: visitor() });
  assert.equal(recheck.status, 400);

  // "Your password was changed" notice.
  const notice = await waitFor(() => brevo.emails.find((e) => /password was changed/i.test(e.body.subject)));
  assert.equal(notice.body.to[0].email, "jo@example.com");
});

test("two clicks at the same moment: only one reset succeeds", async () => {
  await addUser();
  const { token } = await requestLink();
  const [a, b] = await Promise.all([
    app.request("POST", `/api/v1/auth/reset-password/${token}`, { newPassword: "first-pass-11" }, { headers: visitor() }),
    app.request("POST", `/api/v1/auth/reset-password/${token}`, { newPassword: "second-pass-22" }, { headers: visitor() }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [200, 400]);
});

test("an expired link is refused", async () => {
  const user = await addUser();
  const { token } = await requestLink();
  db.users.find((u) => u.id === user.id).forgot_password_expiry = new Date(Date.now() - 1000).toISOString();

  const res = await app.request("POST", `/api/v1/auth/reset-password/${token}`, { newPassword: "brand-new-pass" }, { headers: visitor() });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /invalid or has expired/i);
  assert.equal((await login("jo@example.com", "old-password-1")).status, 200, "password unchanged");
});

test("asking again replaces the older link", async () => {
  await addUser();
  const first = await requestLink();
  const second = await requestLink();
  assert.notEqual(first.token, second.token);

  const old = await app.request("POST", `/api/v1/auth/reset-password/${first.token}`, { newPassword: "brand-new-pass" }, { headers: visitor() });
  assert.equal(old.status, 400);
  const fresh = await app.request("POST", `/api/v1/auth/reset-password/${second.token}`, { newPassword: "brand-new-pass" }, { headers: visitor() });
  assert.equal(fresh.status, 200);
});

test("the stored hash itself does not work as a link", async () => {
  const user = await addUser();
  await requestLink();
  const hash = db.users.find((u) => u.id === user.id).forgot_password_token;
  const res = await app.request("POST", `/api/v1/auth/reset-password/${hash.slice(0, 40)}`, { newPassword: "brand-new-pass" }, { headers: visitor() });
  assert.equal(res.status, 400);
});

test("checks the new password and the link format", async () => {
  await addUser();
  const { token } = await requestLink();

  const short = await app.request("POST", `/api/v1/auth/reset-password/${token}`, { newPassword: "short" }, { headers: visitor() });
  assert.equal(short.status, 422);
  assert.match(short.body.message, /at least 8 characters/);

  const long = await app.request("POST", `/api/v1/auth/reset-password/${token}`, { newPassword: "a".repeat(73) }, { headers: visitor() });
  assert.equal(long.status, 422);
  assert.match(long.body.message, /at most 72/);

  const badToken = await app.request("POST", "/api/v1/auth/reset-password/not-a-token", { newPassword: "brand-new-pass" }, { headers: visitor() });
  assert.equal(badToken.status, 422);
  assert.match(badToken.body.message, /invalid or has expired/i);

  // The token still works after those failed tries.
  const ok = await app.request("POST", `/api/v1/auth/reset-password/${token}`, { newPassword: "brand-new-pass" }, { headers: visitor() });
  assert.equal(ok.status, 200);
});

test("works without Brevo: nothing is sent, and the link is logged in development", async () => {
  await addUser();
  brevoOff();
  const logs = [];
  const original = console.log;
  console.log = (...args) => logs.push(args.join(" "));
  try {
    const res = await app.request("POST", "/api/v1/auth/forgot-password", { email: "jo@example.com" }, { headers: visitor() });
    assert.equal(res.status, 200);
    const line = await waitFor(() => logs.find((l) => /Password reset link for jo@example.com/.test(l)));
    assert.match(line, /reset-password\/[a-f0-9]{40}/);
  } finally {
    console.log = original;
  }
  assert.equal(brevo.emails.length, 0);
});

test("never logs the link in production", async () => {
  await addUser();
  brevoOff();
  const logs = [];
  const original = console.log;
  const env = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  console.log = (...args) => logs.push(args.join(" "));
  try {
    await app.request("POST", "/api/v1/auth/forgot-password", { email: "jo@example.com" }, { headers: visitor() });
    await waitFor(() => db.users[0].forgot_password_token);
    await settle();
  } finally {
    console.log = original;
    process.env.NODE_ENV = env;
  }
  assert.ok(!logs.some((l) => /[a-f0-9]{40}/.test(l)), "no token in the logs");
});

test("rate limit: a 6th reset email request within an hour is refused", async () => {
  await addUser();
  const me = visitor();
  for (let i = 0; i < 5; i += 1) {
    const ok = await app.request("POST", "/api/v1/auth/forgot-password", { email: "jo@example.com" }, { headers: me });
    assert.equal(ok.status, 200);
  }
  const res = await app.request("POST", "/api/v1/auth/forgot-password", { email: "jo@example.com" }, { headers: me });
  assert.equal(res.status, 429);
});
