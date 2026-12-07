import apiClient from "./apiClient";

const MINE = "/api/v1/contact/my-messages";

// Fired after reading or replying so the header badge refreshes.
export const MY_INBOX_CHANGED_EVENT = "inbox:changed";
export const announceMyInboxChange = () => window.dispatchEvent(new Event(MY_INBOX_CHANGED_EVENT));

const fail = (error, fallback) => {
  const data = error.response?.data;
  const err = new Error(data?.message || (error.response ? fallback : "We couldn't reach the store. Check your connection and try again."));
  err.status = error.response?.status;
  throw err;
};

// Resolves to { messages, setupNeeded }.
export const listMyMessages = async () => {
  try {
    const res = await apiClient.get(MINE);
    return res.data.data;
  } catch (error) {
    return fail(error, "Could not load your messages.");
  }
};

// Opening a conversation marks the store's replies read.
export const getMyMessage = async (id) => {
  try {
    const res = await apiClient.get(`${MINE}/${id}`);
    return res.data.data;
  } catch (error) {
    return fail(error, "Could not open this conversation.");
  }
};

export const replyToMyMessage = async (id, body) => {
  try {
    const res = await apiClient.post(`${MINE}/${id}/replies`, { body });
    return res.data.data;
  } catch (error) {
    return fail(error, "Your reply could not be sent. Please try again.");
  }
};

export const getMyUnreadCount = async () => {
  try {
    const res = await apiClient.get(`${MINE}/unread-count`);
    return res.data.data.unread || 0;
  } catch {
    return 0;
  }
};
