import apiClient from "./apiClient";

const AUTH = "/api/v1/auth";

const fail = (error, fallback) => {
  const err = new Error(
    error.response?.data?.message ||
      (error.response ? fallback : "We couldn't reach the store. Check your connection and try again.")
  );
  err.status = error.response?.status;
  return err;
};

// A link works once, and React's development mode runs effects twice, so a
// second call for the same token reuses the first request.
const pending = new Map();

export function verifyEmail(token) {
  if (!pending.has(token)) {
    const request = apiClient
      .get(`${AUTH}/verify-email/${encodeURIComponent(token)}`)
      .then(() => true)
      .catch((error) => {
        pending.delete(token);
        throw fail(error, "This verification link is invalid or has expired.");
      });
    pending.set(token, request);
  }
  return pending.get(token);
}

// Logged-in shoppers only. Replaces any earlier link.
export async function resendVerificationEmail() {
  try {
    const res = await apiClient.post(`${AUTH}/resend-email-verification`, {});
    return res.data.message;
  } catch (error) {
    throw fail(error, "Could not send a new link. Please try again.");
  }
}
