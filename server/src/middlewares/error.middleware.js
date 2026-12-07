import { ApiError } from "../utils/api-error.js";

// Every error the API sends has the same JSON shape:
//   { success: false, message: "What went wrong", errors: [] }
// (plus `code`, e.g. "DEMO_READ_ONLY", on the few errors that set one)
// `errors` lists per-field problems for form validation, e.g.
//   [{ email: "Email is invalid" }], and is empty otherwise.

const isProduction = () => process.env.NODE_ENV === "production";

// Requests that reach no route at all: a JSON 404 instead of Express's HTML page.
export const notFoundHandler = (req, res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

// Turns errors thrown by Express itself or by libraries into a status and a
// message a visitor can understand.
const describe = (err) => {
  if (err instanceof ApiError) {
    return { statusCode: err.statusCode, message: err.message, errors: err.errors, code: err.code };
  }

  // Body that is not valid JSON, e.g. a missing quote or trailing comma.
  if (err?.type === "entity.parse.failed") {
    return { statusCode: 400, message: "The request body is not valid JSON" };
  }
  // Body larger than the limit set in app.js.
  if (err?.type === "entity.too.large") {
    return { statusCode: 413, message: "The request is too large" };
  }
  // A URL with broken encoding, e.g. /products/%E0%A4%A.
  if (err instanceof URIError) {
    return { statusCode: 400, message: "The address is not valid" };
  }

  const status = Number(err?.statusCode || err?.status);
  if (status >= 400 && status < 500) {
    // Errors from Express or middleware that are safe to show (they set
    // `expose` for client errors).
    return {
      statusCode: status,
      message: err.expose !== false && err.message ? err.message : "Bad request",
    };
  }

  // Anything else is a bug or an outage (database down, etc.).
  return { statusCode: 500, message: err?.message };
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  // If part of the response already went out, Express must close it itself.
  if (res.headersSent) return next(err);

  const { statusCode, message, errors, code } = describe(err);
  const isServerError = statusCode >= 500;

  // Server errors are logged in full (with stack) for the developer only.
  if (isServerError) {
    console.error(`[${req.method} ${req.originalUrl}]`, err);
  }

  // Visitors never see stack traces. In production they also never see the
  // details of server errors (database messages, table names, etc.).
  const hide = isServerError && isProduction();

  res.status(statusCode).json({
    success: false,
    message: hide ? "Something went wrong on our side. Please try again later." : message || "Something went wrong",
    errors: hide || !Array.isArray(errors) ? [] : errors,
    // A short machine-readable reason, only for errors that set one on
    // purpose (e.g. DEMO_READ_ONLY), so the site can react to it.
    ...(typeof code === "string" && !hide ? { code } : {}),
  });
};
