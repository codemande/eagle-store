import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";

// Allow the client on another origin to load resources (e.g. images) from the API.
export const securityHeaders = helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
});

// CORS: CLIENT_URL is a comma-separated list. The Vite dev server is always
// allowed outside production.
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
    // No Origin (curl, server-to-server) is allowed; browsers always send one.
    origin: (origin, callback) => {
      if (!origin || origins.includes(normalize(origin))) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
  });
};

// Rate limits (per IP). 429 responses use the standard error JSON shape.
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

// Global limit: stops floods and scrapers.
export const apiLimiter = limiter({
  windowMinutes: 15,
  max: 300,
  message: "Too many requests. Please slow down and try again in a few minutes.",
});

// Only failed logins count, so normal use never locks anyone out.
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

// Sends email: keep tight.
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

// Checks the current password, so it is a guessing vector too.
export const changePasswordLimiter = limiter({
  windowMinutes: 15,
  max: 10,
  message: "Too many password change attempts. Please wait 15 minutes and try again.",
});

// Profile edits (name, phone, saved address).
export const profileLimiter = limiter({
  windowMinutes: 15,
  max: 30,
  message: "Too many profile changes. Please wait a few minutes and try again.",
});

// Prevents verification token guessing.
export const verifyEmailLimiter = limiter({
  windowMinutes: 15,
  max: 20,
  message: "Too many verification attempts. Please wait 15 minutes and try again.",
});

// Sends email.
export const emailLimiter = limiter({
  windowMinutes: 60,
  max: 5,
  message: "Too many emails requested. Please try again in an hour.",
});

// Called automatically by the client, so looser than login.
export const refreshLimiter = limiter({
  windowMinutes: 15,
  max: 60,
  message: "Too many session refresh requests. Please try again later.",
});

// Orders and payments: stops scripted order spam and Stripe abuse.
export const orderLimiter = limiter({
  windowMinutes: 15,
  max: 20,
  message: "Too many checkout attempts. Please wait a few minutes and try again.",
});

// Uploads are up to 5 MB each.
export const uploadLimiter = limiter({
  windowMinutes: 15,
  max: 30,
  message: "Too many photo uploads. Please wait a few minutes and try again.",
});

// Review writes: stops scripted spam.
export const reviewLimiter = limiter({
  windowMinutes: 15,
  max: 20,
  message: "Too many review changes. Please wait a few minutes and try again.",
});

// Public and sends two emails per message: keep tight.
export const contactLimiter = limiter({
  windowMinutes: 60,
  max: 5,
  message: "You've sent several messages already. Please wait an hour, or email us directly.",
});

// Replies in the inbox (shopper and admin). Each one may send an email.
export const replyLimiter = limiter({
  windowMinutes: 15,
  max: 30,
  message: "You've sent a lot of replies in a short time. Please wait a few minutes.",
});

// Support chat messages. Chat is quicker than replies, but each message is
// saved and may email the store, so it is still capped.
export const chatLimiter = limiter({
  windowMinutes: 15,
  max: 40,
  message: "You're sending messages very quickly. Please wait a few minutes and try again.",
});

// Stops scripts from minting demo sessions in a loop.
export const demoLoginLimiter = limiter({
  windowMinutes: 15,
  max: 20,
  message: "Too many demo logins from this network. Please wait a few minutes and try again.",
});

// Wishlist toggles are frequent, so this is loose.
export const wishlistLimiter = limiter({
  windowMinutes: 15,
  max: 120,
  message: "Too many wishlist changes. Please wait a few minutes and try again.",
});

// Behind a proxy, X-Forwarded-For must be trusted or every visitor shares one
// rate limit. Not trusted in development, where it could be spoofed.
// TRUST_PROXY overrides the number of hops.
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
