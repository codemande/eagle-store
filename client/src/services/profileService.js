import apiClient from "./apiClient";

const AUTH = "/api/v1/auth";

// Keeps the server's per-field errors ([{ field: message }]) for inline display.
const fail = (error, fallback) => {
  const data = error.response?.data;
  const err = new Error(
    data?.message ||
      (error.response ? fallback : "We couldn't reach the store. Check your connection and try again.")
  );
  err.status = error.response?.status;
  err.code = data?.code;
  err.fields = Object.assign({}, ...(Array.isArray(data?.errors) ? data.errors : []));
  return err;
};

// { fullname, phone, address } -> { user, addressSaved, message }
export async function updateProfile(details) {
  try {
    const res = await apiClient.patch(`${AUTH}/profile`, details);
    return { ...res.data.data, message: res.data.message };
  } catch (error) {
    throw fail(error, "We couldn't save your profile. Please try again.");
  }
}

// The server sets fresh cookies, so this device stays signed in.
export async function changePassword(oldPassword, newPassword) {
  try {
    const res = await apiClient.post(`${AUTH}/change-password`, { oldPassword, newPassword });
    return res.data.message;
  } catch (error) {
    throw fail(error, "We couldn't change your password. Please try again.");
  }
}
