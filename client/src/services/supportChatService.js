import apiClient from "./apiClient";

const CHAT = "/api/v1/contact/chat";

export const CHAT_MAX = 2000;

const fail = (error, fallback) => {
  const data = error.response?.data;
  const err = new Error(data?.message || (error.response ? fallback : "We couldn't reach the store. Check your connection and try again."));
  err.status = error.response?.status;
  throw err;
};

// Resolves to { conversation | null, unread, setupNeeded }. read: true marks
// the store's replies read (only while the chat panel is open).
// silent: background polling, no loading bar.
export const getSupportChat = async ({ read = false, silent = false } = {}) => {
  try {
    const res = await apiClient.get(CHAT, { params: read ? { read: 1 } : undefined, silent });
    return res.data.data;
  } catch (error) {
    return fail(error, "Could not load the chat.");
  }
};

// Resolves to { conversation, started }.
export const sendSupportChat = async (body) => {
  try {
    const res = await apiClient.post(CHAT, { body });
    return res.data.data;
  } catch (error) {
    return fail(error, "Your message could not be sent. Please try again.");
  }
};

// Turns a conversation into chat lines, oldest first.
export const chatLines = (conversation) => {
  if (!conversation) return [];
  return [
    { _id: `${conversation._id}-first`, from: "customer", body: conversation.message, createdAt: conversation.createdAt },
    ...conversation.replies,
  ];
};
