import express from "express";
import cookieParser from "cookie-parser";
import {
  securityHeaders,
  corsMiddleware,
  apiLimiter,
  trustProxySetting,
} from "./middlewares/security.middleware.js";

const app = express();

// Real visitor IPs behind a hosting proxy (needed for fair rate limits).
app.set("trust proxy", trustProxySetting());
// Don't advertise "X-Powered-By: Express".
app.disable("x-powered-by");

// Security headers, then CORS (localhost:5173 in dev + every URL in CLIENT_URL).
app.use(securityHeaders);
app.use(corsMiddleware());

// Basic configurations (small body limit: this API only takes short forms)
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(cookieParser());

// Overall rate limit for the API. Login, register and password reset have
// their own, stricter limits in routes/auth.routes.js.
app.use("/api/v1", apiLimiter);

// Import the routes
import healthCheckRouter from "./routes/healthcheck.routes.js";
import authRouter from "./routes/auth.routes.js";
import productRoutes from "./routes/product.routes.js";

app.use("/api/v1/healthcheck", healthCheckRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/products", productRoutes);

// Unknown API routes get a JSON 404 instead of Express's HTML page.
app.use("/api/v1", (req, res) => {
  res.status(404).json({ success: false, message: "Route not found", errors: [] });
});

// Send errors as JSON ({ success, message }) so the client can show the
// real reason, e.g. "Invalid Credentials", instead of an HTML error page.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || err.status || 500;
  if (statusCode >= 500) console.error(err);
  // In production, don't show visitors internal details (database errors etc.).
  const hideDetails = statusCode >= 500 && process.env.NODE_ENV === "production";
  res.status(statusCode).json({
    success: false,
    message: hideDetails ? "Something went wrong" : err.message || "Something went wrong",
    errors: err.errors || [],
  });
});

export default app;