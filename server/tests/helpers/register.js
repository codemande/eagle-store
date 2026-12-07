// Loaded with `node --import` before any test (see "test" in package.json).
import { register } from "node:module";

register("./hooks.js", import.meta.url);

// Settings the server needs, with safe test values. Real .env is NOT loaded.
process.env.NODE_ENV = "test";
process.env.ACCESS_TOKEN_SECRET = "test-access-secret";
process.env.ACCESS_TOKEN_EXPIRY = "15m";
process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret";
process.env.REFRESH_TOKEN_EXPIRY = "1d";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.SITE_URL = "https://eagle-store.test";
process.env.MAIL_FROM_NAME = "Eagle Store";
delete process.env.FORGOT_PASSWORD_REDIRECT_URL;
delete process.env.CONTACT_TO_EMAIL;
delete process.env.STRIPE_SECRET_KEY;
// Trust one proxy hop so each test can act as its own visitor (own IP, own
// rate limits) by sending an X-Forwarded-For header.
process.env.TRUST_PROXY = "1";
