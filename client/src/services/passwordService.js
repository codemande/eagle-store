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

// Always answers the same message, whether or not the email has an account.
export async function requestPasswordReset(email) {
  try {
    const res = await apiClient.post(`${AUTH}/forgot-password`, { email });
    return res.data.message;
  } catch (error) {
    throw fail(error, "Could not send the reset link. Please try again.");
  }
}

// Resolves when the link is still good; throws (status 400/422) when it is
// wrong, used or expired.
export async function checkResetToken(token) {
  try {
    await apiClient.get(`${AUTH}/reset-password/${encodeURIComponent(token)}`);
    return true;
  } catch (error) {
    throw fail(error, "This reset link is invalid or has expired. Please ask for a new one.");
  }
}

export async function resetPassword(token, newPassword) {
  try {
    const res = await apiClient.post(`${AUTH}/reset-password/${encodeURIComponent(token)}`, { newPassword });
    return res.data.message;
  } catch (error) {
    throw fail(error, "Could not reset your password. Please try again.");
  }
}
