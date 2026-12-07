import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";

// ---------------------------------------------------------------------------
// Security headers (helmet)
// ---------------------------------------------------------------------------
// This server only returns JSON, so helmet's defaults fit. The one change:
// allow other sites (the Vercel client) to load files from this API, such as
// product images, which helmet blocks by default.
export const securityHeaders = helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
});

// ---------------------------------------------------------------------------
// CORS: which websites may call this API with the login cookies
// ---------------------------------------------------------------------------
// CLIENT_URL can hold one URL or several separated by commas, for example:
//   CLIENT_URL=http://localhost:5173,https://eagle-store.vercel.app
// Outside production the Vite dev client (localhost:5173) is always allowed.
const normalize = (url) => url.trim().replace(/\/+$/, "");

export const allowedOrigins = () => {
  const list = (process.env.CLIENT_URL || "")
    .split(",")
    .map(normalize)
    .filter(Boolean);
  if (process.env.NODE_ENV !== "production") {
    list.push("http://localhost:5173", "http://127.0.0.1:5173");
  }
  return [...new Set(list)];
};

export const corsMiddleware = () => {
  const origins = allowedOrigins();
  return cors({
    // Requests with no Origin header (curl, Postman, server-to-server) are
    // allowed; browsers always send one, and only the listed sites get the
    // CORS headers that let a page read the response.
    origin: (origin, callback) => {
      if (!origin || origins.includes(normalize(origin))) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
  });
};

// ---------------------------------------------------------------------------
// Rate limits
// ---------------------------------------------------------------------------
// Counted per visitor IP address. Each limit answers with HTTP 429 and the
// same JSON shape as other errors: { success: false, message, errors }.
const limiter = ({ windowMinutes, max, message, ...rest }) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res, next, options) => {
      res.status(options.statusCode).json({ success: false, message, errors: [] });
    },
    ...rest,
  });

// Every /api/v1 request: generous, just stops floods and scrapers.
export const apiLimiter = limiter({
  windowMinutes: 15,
  max: 300,
  message: "Too many requests. Please slow down and try again in a few minutes.",
});

// Login: only failed attempts count, so a real user is never locked out by
// logging in normally, but password guessing is stopped after 10 misses.
export const loginLimiter = limiter({
  windowMinutes: 15,
  max: 10,
  skipSuccessfulRequests: true,
  message: "Too many failed login attempts. Please wait 15 minutes and try again.",
});

export const registerLimiter = limiter({
  windowMinutes: 60,
  max: 5,
  message: "Too many accounts created from this network. Please try again in an hour.",
});

// Forgot password sends an email, so keep it tight to stop email spam.
export const forgotPasswordLimiter = limiter({
  windowMinutes: 60,
  max: 5,
  message: "Too many password reset requests. Please try again in an hour.",
});

export const resetPasswordLimiter = limiter({
  windowMinutes: 15,
  max: 10,
  message: "Too many password reset attempts. Please wait 15 minutes and try again.",
});

// Changing the password checks the old one, so it is another way to guess it.
export const changePasswordLimiter = limiter({
  windowMinutes: 15,
  max: 10,
  message: "Too many password change attempts. Please wait 15 minutes and try again.",
});

// Links in verification emails: stops guessing of verification tokens.
export const verifyEmailLimiter = limiter({
  windowMinutes: 15,
  max: 20,
  message: "Too many verification attempts. Please wait 15 minutes and try again.",
});

// Resending the verification email also sends mail.
export const emailLimiter = limiter({
  windowMinutes: 60,
  max: 5,
  message: "Too many emails requested. Please try again in an hour.",
});

// Refresh is called by the site on its own (page load, expired access token),
// so this is looser than login but still stops token guessing.
export const refreshLimiter = limiter({
  windowMinutes: 15,
  max: 60,
  message: "Too many session refresh requests. Please try again later.",
});

// Placing an order or starting a payment: plenty for a real shopper, but
// stops scripts from filling the orders table or hammering Stripe.
export const orderLimiter = limiter({
  windowMinutes: 15,
  max: 20,
  message: "Too many checkout attempts. Please wait a few minutes and try again.",
});

// Admin photo uploads: each one is up to 5 MB of storage, so cap them.
export const uploadLimiter = limiter({
  windowMinutes: 15,
  max: 30,
  message: "Too many photo uploads. Please wait a few minutes and try again.",
});

// Writing, editing or deleting reviews: enough for a real shopper, but stops
// review spam from scripts.
export const reviewLimiter = limiter({
  windowMinutes: 15,
  max: 20,
  message: "Too many review changes. Please wait a few minutes and try again.",
});

// Contact form: anyone can send it and each message sends two emails, so
// keep it tight to stop spam (a real visitor rarely writes more than once).
export const contactLimiter = limiter({
  windowMinutes: 60,
  max: 5,
  message: "You've sent several messages already. Please wait an hour, or email us directly.",
});

// "Try the admin demo" button: plenty for real visitors, stops scripts from
// minting demo sessions in a loop.
export const demoLoginLimiter = limiter({
  windowMinutes: 15,
  max: 20,
  message: "Too many demo logins from this network. Please wait a few minutes and try again.",
});

// Adding and removing wishlist items (hearts are clicked often, so it's loose).
export const wishlistLimiter = limiter({
  windowMinutes: 15,
  max: 120,
  message: "Too many wishlist changes. Please wait a few minutes and try again.",
});

// ---------------------------------------------------------------------------
// Proxy setting
// ---------------------------------------------------------------------------
// When the API runs behind a host's proxy (Render, Railway, Fly, etc.), the
// visitor's real IP is in the X-Forwarded-For header. Without trusting the
// proxy every visitor would share one IP and one rate limit. In development
// nothing sits in front of the server, so the header is not trusted (it could
// be faked to dodge the limits). Override with TRUST_PROXY (a number of hops).
export const trustProxySetting = () => {
  const raw = process.env.TRUST_PROXY;
  if (raw !== undefined && raw !== "") {
    if (raw === "true") return true;
    if (raw === "false") return false;
    const n = Number(raw);
    return Number.isNaN(n) ? raw : n;
  }
  return process.env.NODE_ENV === "production" ? 1 : false;
};
