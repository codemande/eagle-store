import express from "express";
import cookieParser from "cookie-parser";
import {
  securityHeaders,
  corsMiddleware,
  apiLimiter,
  trustProxySetting,
} from "./middlewares/security.middleware.js";
import { notFoundHandler, errorHandler } from "./middlewares/error.middleware.js";
import { stripeWebhook } from "./controllers/payment.controller.js";

const app = express();

// Real visitor IPs behind a hosting proxy (needed for fair rate limits).
app.set("trust proxy", trustProxySetting());
// Don't advertise "X-Powered-By: Express".
app.disable("x-powered-by");

// Security headers, then CORS (localhost:5173 in dev + every URL in CLIENT_URL).
app.use(securityHeaders);
app.use(corsMiddleware());

// Stripe webhook: must read the raw body (to check Stripe's signature), so it
// is registered before express.json(). Stripe's servers call it, not browsers.
app.post("/api/v1/payments/webhook", express.raw({ type: "application/json", limit: "1mb" }), stripeWebhook);

// Basic configurations (small body limit: this API only takes short forms)
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(cookieParser());

// API answers are per-user and change often: never let a CDN (Vercel's proxy)
// or the browser cache them.
app.use("/api/v1", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// Health check (Render's health check and uptime pingers like UptimeRobot
// call it often), so it comes before the rate limit and never gets a 429.
app.use("/api/v1/healthcheck", healthCheckRouter);

// Overall rate limit for the API. Login, register and password reset have
// their own, stricter limits in routes/auth.routes.js.
app.use("/api/v1", apiLimiter);

// Import the routes
import healthCheckRouter from "./routes/healthcheck.routes.js";
import authRouter from "./routes/auth.routes.js";
import productRoutes from "./routes/product.routes.js";
import orderRoutes from "./routes/order.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import reviewRoutes from "./routes/review.routes.js";
import wishlistRoutes from "./routes/wishlist.routes.js";
import contactRoutes from "./routes/contact.routes.js";

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/products", productRoutes);
app.use("/api/v1/orders", orderRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/reviews", reviewRoutes);
app.use("/api/v1/wishlist", wishlistRoutes);
app.use("/api/v1/contact", contactRoutes);

// Errors: unknown routes get a JSON 404, and every error (thrown in a route,
// a rejected promise, bad JSON, etc.) ends in errorHandler, which always
// answers { success: false, message, errors } and hides internals in production.
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
