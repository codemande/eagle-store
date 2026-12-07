import { ApiError } from "../utils/api-error.js";

// Error shape: { success: false, message, errors: [{ field: msg }], code? }

const isProduction = () => process.env.NODE_ENV === "production";

export const notFoundHandler = (req, res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

// Maps Express and library errors to a status and a user-facing message.
const describe = (err) => {
  if (err instanceof ApiError) {
    return { statusCode: err.statusCode, message: err.message, errors: err.errors, code: err.code };
  }

  if (err?.type === "entity.parse.failed") {
    return { statusCode: 400, message: "The request body is not valid JSON" };
  }
  if (err?.type === "entity.too.large") {
    return { statusCode: 413, message: "The request is too large" };
  }
  if (err instanceof URIError) {
    return { statusCode: 400, message: "The address is not valid" };
  }

  const status = Number(err?.statusCode || err?.status);
  if (status >= 400 && status < 500) {
    // http-errors set `expose` on client errors that are safe to show.
    return {
      statusCode: status,
      message: err.expose !== false && err.message ? err.message : "Bad request",
    };
  }

  return { statusCode: 500, message: err?.message };
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  // Headers already sent: delegate to Express.
  if (res.headersSent) return next(err);

  const { statusCode, message, errors, code } = describe(err);
  const isServerError = statusCode >= 500;

  
  if (isServerError) {
    console.error(`[${req.method} ${req.originalUrl}]`, err);
  }

  // Never expose stack traces; hide 5xx details in production.
  const hide = isServerError && isProduction();

  res.status(statusCode).json({
    success: false,
    message: hide ? "Something went wrong on our side. Please try again later." : message || "Something went wrong",
    errors: hide || !Array.isArray(errors) ? [] : errors,
    ...(typeof code === "string" && !hide ? { code } : {}),
  });
};
