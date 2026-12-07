// Profile page:
//   PATCH /api/v1/auth/profile          { fullname, phone, address }
//   POST  /api/v1/auth/change-password  { oldPassword, newPassword }
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { db, resetDb, missingColumns } from "./helpers/supabase-mock.js";
import { startApp, startFakeBrevo, brevoOn, waitFor, settle, visitor } from "./helpers/server.js";

let app;
let brevo;
let jo;

const addUser = async (fields = {}) => {
  const row = {
    id: crypto.randomUUID(),
    email: "jo@example.com",
    fullname: "Jo Green",
    phone: `+1555${Math.floor(1e6 + Math.random() * 9e6)}`,
    password_hash: await bcrypt.hash("old-password-1", 4),
    role: "user",
    refresh_token: "refresh-on-another-device",
    created_at: "2026-01-15T10:00:00.000Z",
    ...fields,
  };
  db.users.push(row);
  return row;
};

const cookieFor = (user, extra = {}) =>
  `accessToken=${jwt.sign({ _id: user.id, email: user.email, ...extra }, process.env.ACCESS_TOKEN_SECRET, { expiresIn: "15m" })}`;

const as = (cookie) => ({ headers: { cookie, ...visitor() } });

const cookiesFrom = (res) =>
  res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .filter((c) => !c.endsWith("="))
    .join("; ");

const login = (email, password) =>
  app.request("POST", "/api/v1/auth/login", { email, password }, { headers: visitor() });

const PROFILE = { fullname: "Jo Greenwood", phone: "+234 801 234 5678", address: "7 Palm Avenue, Ikeja, Lagos" };

before(async () => {
  brevo = await startFakeBrevo();
  app = await startApp();
});
after(async () => {
  await app.close();
  await brevo.close();
});
afterEach(() => settle(150));
beforeEach(async () => {
  resetDb();
  brevo.emails.length = 0;
  brevoOn(brevo);
  delete process.env.ENABLE_DEMO_ADMIN;
  jo = await addUser();
});

// Profile details

test("saves name, phone and a default shipping address, and returns the updated user", async () => {
  const res = await app.request("PATCH", "/api/v1/auth/profile", PROFILE, as(cookieFor(jo)));
  assert.equal(res.status, 200);
  assert.equal(res.body.data.addressSaved, true);
  const user = res.body.data.user;
  assert.equal(user.fullname, "Jo Greenwood");
  assert.equal(user.phone, "+2348012345678", "phone stored in the same format as sign-up");
  assert.equal(user.shippingAddress, "7 Palm Avenue, Ikeja, Lagos");
  assert.equal(user.email, "jo@example.com");
  assert.equal(user.passwordHash, undefined, "no secrets in the reply");
  assert.equal(user.refreshToken, undefined);

  const row = db.users.find((u) => u.id === jo.id);
  assert.equal(row.shipping_address, "7 Palm Avenue, Ikeja, Lagos");

  // The saved address comes back with the session (prefills checkout).
  const me = await app.request("GET", "/api/v1/auth/current-user", undefined, as(cookieFor(jo)));
  assert.equal(me.body.data.shippingAddress, "7 Palm Avenue, Ikeja, Lagos");
  assert.equal(me.body.data.createdAt, "2026-01-15T10:00:00.000Z", "member-since date is available");
});

test("an empty address clears the saved one", async () => {
  db.users[0].shipping_address = "Old address, Somewhere 123";
  const res = await app.request("PATCH", "/api/v1/auth/profile", { ...PROFILE, address: "" }, as(cookieFor(jo)));
  assert.equal(res.status, 200);
  assert.equal(db.users[0].shipping_address, null);
});

test("email can't be changed from the profile page", async () => {
  const res = await app.request("PATCH", "/api/v1/auth/profile", { ...PROFILE, email: "evil@example.com", role: "admin" }, as(cookieFor(jo)));
  assert.equal(res.status, 200);
  assert.equal(db.users[0].email, "jo@example.com");
  assert.equal(db.users[0].role, "user", "role can't be set either");
});

test("rejects bad profile details with a field error", async () => {
  const cases = [
    [{ ...PROFILE, fullname: "J" }, "fullname"],
    [{ ...PROFILE, phone: "12" }, "phone"],
    [{ ...PROFILE, phone: "0801 234 5678" }, "phone"],
    [{ ...PROFILE, address: "short" }, "address"],
  ];
  for (const [body, field] of cases) {
    const res = await app.request("PATCH", "/api/v1/auth/profile", body, as(cookieFor(jo)));
    assert.equal(res.status, 422, `${field} should be rejected`);
    assert.ok(res.body.errors.some((e) => field in e), `${field} error is reported`);
  }
  assert.equal(db.users[0].fullname, "Jo Green", "nothing saved");
});

test("a phone number used by another account is refused with 409", async () => {
  await addUser({ email: "sam@example.com", phone: "+2348012345678" });
  const res = await app.request("PATCH", "/api/v1/auth/profile", PROFILE, as(cookieFor(jo)));
  assert.equal(res.status, 409);
  assert.match(res.body.message, /already used/);
  assert.ok(res.body.errors.some((e) => "phone" in e));
});

test("needs a logged-in user", async () => {
  const res = await app.request("PATCH", "/api/v1/auth/profile", PROFILE, { headers: visitor() });
  assert.equal(res.status, 401);
});

test("without the address column it still saves name and phone and says why the address wasn't saved", async () => {
  missingColumns.users = ["shipping_address"];
  const res = await app.request("PATCH", "/api/v1/auth/profile", PROFILE, as(cookieFor(jo)));
  assert.equal(res.status, 200);
  assert.equal(res.body.data.addressSaved, false);
  assert.match(res.body.message, /address couldn't be saved/);
  assert.equal(db.users[0].fullname, "Jo Greenwood");
  assert.equal(db.users[0].shipping_address, undefined);
});

test("the read-only demo admin can't edit a profile or change the password", async () => {
  process.env.ENABLE_DEMO_ADMIN = "true";
  const demo = await addUser({ email: "demo-admin@eaglestore.example", phone: "+15550000001", role: "demo_admin" });
  const cookie = cookieFor(demo, { demo: true });

  const profile = await app.request("PATCH", "/api/v1/auth/profile", PROFILE, as(cookie));
  assert.equal(profile.status, 403);
  assert.equal(profile.body.code, "DEMO_READ_ONLY");

  const password = await app.request("POST", "/api/v1/auth/change-password", { oldPassword: "x", newPassword: "new-password-1" }, as(cookie));
  assert.equal(password.status, 403);
  assert.equal(password.body.code, "DEMO_READ_ONLY");

  const row = db.users.find((u) => u.id === demo.id);
  assert.equal(row.fullname, "Jo Green");
  assert.equal(row.password_hash, demo.password_hash);
});

// Change password

test("changing the password keeps this device signed in, signs other devices out and sends the email", async () => {
  const signIn = await login("jo@example.com", "old-password-1");
  assert.equal(signIn.status, 200);
  const thisDevice = cookiesFrom(signIn);
  const otherDevice = cookiesFrom(await login("jo@example.com", "old-password-1"));

  const res = await app.request(
    "POST",
    "/api/v1/auth/change-password",
    { oldPassword: "old-password-1", newPassword: "brand-new-pass-2" },
    as(thisDevice)
  );
  assert.equal(res.status, 200);
  assert.match(res.body.message, /still signed in/);

  // Fresh cookies for this device.
  const fresh = cookiesFrom(res);
  assert.match(fresh, /accessToken=/);
  assert.match(fresh, /refreshToken=/);
  const me = await app.request("GET", "/api/v1/auth/current-user", undefined, as(fresh));
  assert.equal(me.status, 200, "this device stays signed in");

  // The other device's access token and refresh token no longer work.
  const other = await app.request("GET", "/api/v1/auth/current-user", undefined, as(otherDevice));
  assert.equal(other.status, 401);
  const otherRefresh = await app.request("POST", "/api/v1/auth/refresh-token", {}, as(otherDevice));
  assert.equal(otherRefresh.status, 401);

  // Old password is gone, new one works.
  assert.equal((await login("jo@example.com", "old-password-1")).status, 401);
  assert.equal((await login("jo@example.com", "brand-new-pass-2")).status, 200);

  const mail = await waitFor(() => brevo.emails.find((m) => m.body.tags?.includes("password-changed")));
  assert.equal(mail.body.to[0].email, "jo@example.com");
  assert.match(mail.body.subject, /password was changed/);
  assert.match(mail.body.textContent, /still signed in on the device you used/);
});

test("a wrong current password is refused and nothing changes", async () => {
  const res = await app.request(
    "POST",
    "/api/v1/auth/change-password",
    { oldPassword: "not-my-password", newPassword: "brand-new-pass-2" },
    as(cookieFor(jo))
  );
  assert.equal(res.status, 400);
  assert.match(res.body.message, /current password is not correct/);
  assert.ok(res.body.errors.some((e) => "oldPassword" in e));
  assert.equal(db.users[0].password_hash, jo.password_hash);
  await settle(100);
  assert.equal(brevo.emails.length, 0, "no email when nothing changed");
});

test("the new password must be 8 to 72 characters and different from the current one", async () => {
  const tries = [
    ["short", /at least 8/],
    ["x".repeat(73), /at most 72/],
    ["old-password-1", /different/],
  ];
  for (const [newPassword, message] of tries) {
    const res = await app.request("POST", "/api/v1/auth/change-password", { oldPassword: "old-password-1", newPassword }, as(cookieFor(jo)));
    assert.equal(res.status, 422);
    assert.match(res.body.message, message);
  }
  assert.equal(db.users[0].password_hash, jo.password_hash);
});
