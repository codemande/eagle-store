import apiClient from "./apiClient";

const MESSAGES = "/api/v1/contact/messages";

// Fired after any inbox change so the unread badge refreshes.
export const INBOX_CHANGED_EVENT = "admin:inbox-changed";
export const announceInboxChange = () => window.dispatchEvent(new Event(INBOX_CHANGED_EVENT));

const fail = (error, fallback) => {
  const data = error.response?.data;
  const err = new Error(data?.message || (error.response ? fallback : "Can't reach the server. Is it running?"));
  err.status = error.response?.status;
  err.code = data?.code;
  throw err;
};

// Resolves to { messages, page, pageSize, total, totalPages, view, counts, setupNeeded }.
export const listMessages = async ({ view = "inbox", search = "", page = 1 } = {}) => {
  const params = { view, page };
  if (search.trim()) params.search = search.trim();
  try {
    const res = await apiClient.get(MESSAGES, { params });
    return { ...res.data.data, notice: res.data.message };
  } catch (error) {
    return fail(error, "Could not load messages.");
  }
};

// Opening a message marks it read on the server.
export const getMessage = async (id) => {
  try {
    const res = await apiClient.get(`${MESSAGES}/${id}`);
    return res.data.data;
  } catch (error) {
    return fail(error, "Could not open the message.");
  }
};

// changes: { read?: boolean, archived?: boolean }
export const updateMessage = async (id, changes) => {
  try {
    const res = await apiClient.patch(`${MESSAGES}/${id}`, changes);
    return { message: res.data.data, notice: res.data.message };
  } catch (error) {
    return fail(error, "Could not update the message.");
  }
};

// Saves the reply and emails it to the sender. Resolves to { thread, notice }.
export const replyToMessage = async (id, body) => {
  try {
    const res = await apiClient.post(`${MESSAGES}/${id}/replies`, { body });
    return { thread: res.data.data, notice: res.data.message };
  } catch (error) {
    return fail(error, "Could not send the reply.");
  }
};

export const deleteMessage = async (id) => {
  try {
    await apiClient.delete(`${MESSAGES}/${id}`);
  } catch (error) {
    return fail(error, "Could not delete the message.");
  }
};

export const getUnreadCount = async () => {
  try {
    const res = await apiClient.get(`${MESSAGES}/unread-count`);
    return res.data.data.unread || 0;
  } catch {
    return 0;
  }
};
