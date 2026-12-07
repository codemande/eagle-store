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

// Resolve real client IPs behind the hosting proxy (for rate limiting).
app.set("trust proxy", trustProxySetting());
app.disable("x-powered-by");

app.use(securityHeaders);
app.use(corsMiddleware());

// The Stripe webhook needs the raw body for signature verification,
// so it must be registered before express.json().
app.post("/api/v1/payments/webhook", express.raw({ type: "application/json", limit: "1mb" }), stripeWebhook);


app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(cookieParser());

// Responses are per-user: never cache them at the proxy or in the browser.
app.use("/api/v1", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// Registered before the rate limiter so uptime pings are never throttled.
app.use("/api/v1/healthcheck", healthCheckRouter);

// Global limit; auth routes add stricter limits of their own.
app.use("/api/v1", apiLimiter);

import healthCheckRouter from "./routes/healthcheck.routes.js";
import authRouter from "./routes/auth.routes.js";
import productRoutes from "./routes/product.routes.js";
import orderRoutes from "./routes/order.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import reviewRoutes from "./routes/review.routes.js";
import wishlistRoutes from "./routes/wishlist.routes.js";
import contactRoutes from "./routes/contact.routes.js";
import adminRoutes from "./routes/admin.routes.js";

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/products", productRoutes);
app.use("/api/v1/orders", orderRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/reviews", reviewRoutes);
app.use("/api/v1/wishlist", wishlistRoutes);
app.use("/api/v1/contact", contactRoutes);
app.use("/api/v1/admin", adminRoutes);


app.use(notFoundHandler);
app.use(errorHandler);

export default app;
