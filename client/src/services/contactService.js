import apiClient from "./apiClient";

// Errors carry the server's message (ready to show), the HTTP status and the
// per-field errors ({ field: message }) when the server sent them.
const fail = (error, fallback) => {
  const err = new Error(error.response?.data?.message || fallback);
  err.status = error.response?.status;
  err.fields = Object.assign({}, ...(error.response?.data?.errors || []));
  return err;
};

// { name, email, phone, message, website } -> the server's thank-you message
export async function sendContactMessage(form) {
  try {
    const res = await apiClient.post("/api/v1/contact", form);
    return res.data.message;
  } catch (error) {
    if (!error.response) {
      throw fail(error, "We couldn't reach the store. Check your connection and try again.");
    }
    throw fail(error, "Your message could not be sent. Please try again.");
  }
}
