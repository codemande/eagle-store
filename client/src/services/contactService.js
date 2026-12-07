import apiClient from "./apiClient";

const fail = (error, fallback) => {
  const err = new Error(error.response?.data?.message || fallback);
  err.status = error.response?.status;
  err.fields = Object.assign({}, ...(error.response?.data?.errors || []));
  return err;
};

export async function sendContactMessage(form) {
  try {
    const res = await apiClient.post("/api/v1/contact", form);
    // inInbox: the sender was logged in, so replies also show in their Inbox.
    return { text: res.data.message, inInbox: !!res.data.data?.inInbox };
  } catch (error) {
    if (!error.response) {
      throw fail(error, "We couldn't reach the store. Check your connection and try again.");
    }
    throw fail(error, "Your message could not be sent. Please try again.");
  }
}
