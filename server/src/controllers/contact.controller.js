import {
  addReply,
  countUserUnreadReplies,
  createContactMessage,
  getInboxThread,
  getLatestUserConversation,
  createChatConversation,
  getUserMessage,
  listUserMessages,
  markRepliesRead,
  countInboxMessages,
  countUnreadMessages,
  deleteInboxMessage,
  getInboxMessage,
  INBOX_PAGE_SIZE,
  INBOX_VIEWS,
  InboxSetupError,
  listInboxMessages,
  updateInboxMessage,
} from "../models/message.models.js";
import { sendChatStartedNotice, sendContactEmails, sendContactReplyEmail, sendCustomerReplyNotice } from "../utils/contact-emails.js";
import { DEMO_HIDDEN_MESSAGE, isDemoUser, maskContactMessage } from "../utils/demo.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";

const THANKS = "Thanks! Your message has been sent. We'll get back to you soon.";

// POST /api/v1/contact
// Saves the message, then sends the emails in the background.
const sendContactMessage = asyncHandler(async (req, res) => {
  const { name, email, phone, message, website } = req.body;

  // Honeypot: a filled "website" field means a bot. Reply normally, save nothing.
  if (website) {
    return res.status(201).json(new ApiResponse(201, {}, THANKS));
  }

  // Logged in (optionalUser): the conversation also shows in their Inbox.
  const userId = req.user?._id;
  const saved = await createContactMessage({ name, email, phone, message, userId });

  sendContactEmails(saved).catch(() => {});

  return res
    .status(201)
    .json(new ApiResponse(201, { id: saved.id, inInbox: !!(userId && saved.userId) }, THANKS));
});

// Admin inbox. The demo admin can read (masked) but never changes anything.

const first = (value) => (Array.isArray(value) ? value[0] : value);
const maskFor = (user, message) => {
  if (!isDemoUser(user)) return message;
  const masked = maskContactMessage(message);
  if (Array.isArray(masked.replies)) {
    masked.replies = masked.replies.map((r) => ({ ...r, body: DEMO_HIDDEN_MESSAGE }));
  }
  return masked;
};

const EMPTY_COUNTS = { inbox: 0, unread: 0, archived: 0 };

// GET /api/v1/contact/messages?view=inbox|unread|read|archived&search=&page=
// A database without the inbox columns gets setupNeeded: true instead of an
// error, so the page can show what to run.
const listMessages = asyncHandler(async (req, res) => {
  const view = INBOX_VIEWS.includes(first(req.query.view)) ? first(req.query.view) : "inbox";
  const page = Math.min(Math.max(parseInt(first(req.query.page), 10) || 1, 1), 1000);
  // Searching hidden text would reveal it, so the demo can't search.
  const search = isDemoUser(req.user) ? "" : String(first(req.query.search) ?? "");

  try {
    const [result, counts] = await Promise.all([
      listInboxMessages({ view, search, page }),
      countInboxMessages(),
    ]);
    result.messages = result.messages.map((m) => maskFor(req.user, m));
    return res
      .status(200)
      .json(new ApiResponse(200, { ...result, view, counts, setupNeeded: false }, "Messages fetched"));
  } catch (error) {
    if (!(error instanceof InboxSetupError)) throw error;
    return res.status(200).json(
      new ApiResponse(
        200,
        { messages: [], page: 1, pageSize: INBOX_PAGE_SIZE, total: 0, totalPages: 1, view, counts: EMPTY_COUNTS, setupNeeded: true },
        error.message
      )
    );
  }
});

// GET /api/v1/contact/messages/unread-count (for the nav badge)
const unreadCount = asyncHandler(async (req, res) => {
  try {
    const unread = await countUnreadMessages();
    return res.status(200).json(new ApiResponse(200, { unread, setupNeeded: false }, "Unread count"));
  } catch (error) {
    if (!(error instanceof InboxSetupError)) throw error;
    return res.status(200).json(new ApiResponse(200, { unread: 0, setupNeeded: true }, error.message));
  }
});

// GET /api/v1/contact/messages/:id
// Opening a message marks it read (not for the demo admin, which never writes).
const getMessage = asyncHandler(async (req, res) => {
  let thread = await getInboxThread(req.params.id);
  if (!thread) throw new ApiError(404, "Message not found");

  if (!isDemoUser(req.user)) {
    const unreadReplies = thread.replies.some((r) => r.from === "customer" && !r.readAt);
    if (!thread.readAt || unreadReplies) {
      await updateInboxMessage(thread._id, { read: true });
      await markRepliesRead(thread._id, "admin");
      thread = await getInboxThread(thread._id);
    }
  }
  return res.status(200).json(new ApiResponse(200, maskFor(req.user, thread), "Message fetched"));
});

// POST /api/v1/contact/messages/:id/replies  { body }
// Saves the reply (shown in the shopper's Inbox) and emails it to the sender.
const replyToMessage = asyncHandler(async (req, res) => {
  const message = await getInboxMessage(req.params.id);
  if (!message) throw new ApiError(404, "Message not found");

  const reply = await addReply({ messageId: message._id, role: "admin", authorId: req.user._id, body: req.body.body });
  sendContactReplyEmail(message, reply).catch(() => {});

  const thread = await getInboxThread(message._id);
  const where = message.hasAccount ? "emailed to them and shown in their Inbox" : "emailed to them";
  return res.status(201).json(new ApiResponse(201, thread, `Reply sent: ${where}`));
});

// PATCH /api/v1/contact/messages/:id  { read?: boolean, archived?: boolean }
const updateMessage = asyncHandler(async (req, res) => {
  const { read, archived } = req.body;
  const message = await updateInboxMessage(req.params.id, { read, archived });
  if (!message) throw new ApiError(404, "Message not found");

  let text = "Message updated";
  if (archived === true) text = "Message archived";
  else if (archived === false) text = "Message moved back to the inbox";
  else if (read === false) text = "Marked as unread";
  else if (read === true) text = "Marked as read";
  return res.status(200).json(new ApiResponse(200, message, text));
});

// DELETE /api/v1/contact/messages/:id
const deleteMessage = asyncHandler(async (req, res) => {
  const deleted = await deleteInboxMessage(req.params.id);
  if (!deleted) throw new ApiError(404, "Message not found");
  return res.status(200).json(new ApiResponse(200, { _id: req.params.id }, "Message deleted"));
});

// Shopper inbox: messages they sent while logged in, with the store's replies.
// A database without the inbox update answers with an empty list.

// GET /api/v1/contact/my-messages
const myMessages = asyncHandler(async (req, res) => {
  try {
    const messages = await listUserMessages(req.user._id);
    return res.status(200).json(new ApiResponse(200, { messages, setupNeeded: false }, "Messages fetched"));
  } catch (error) {
    if (!(error instanceof InboxSetupError)) throw error;
    return res.status(200).json(new ApiResponse(200, { messages: [], setupNeeded: true }, "Your inbox isn't available yet"));
  }
});

// GET /api/v1/contact/my-messages/unread-count
const myUnreadCount = asyncHandler(async (req, res) => {
  try {
    const unread = await countUserUnreadReplies(req.user._id);
    return res.status(200).json(new ApiResponse(200, { unread }, "Unread count"));
  } catch (error) {
    if (!(error instanceof InboxSetupError)) throw error;
    return res.status(200).json(new ApiResponse(200, { unread: 0 }, "Unread count"));
  }
});

// GET /api/v1/contact/my-messages/:id  (marks the store's replies read)
const myMessage = asyncHandler(async (req, res) => {
  let message = await getUserMessage(req.user._id, req.params.id);
  if (!message) throw new ApiError(404, "Message not found");
  if (message.unreadReplies > 0 && !isDemoUser(req.user)) {
    await markRepliesRead(message._id, "customer");
    message = await getUserMessage(req.user._id, req.params.id);
  }
  return res.status(200).json(new ApiResponse(200, message, "Message fetched"));
});

// POST /api/v1/contact/my-messages/:id/replies  { body }
const replyToMine = asyncHandler(async (req, res) => {
  const own = await getUserMessage(req.user._id, req.params.id);
  if (!own) throw new ApiError(404, "Message not found");

  const reply = await addReply({ messageId: own._id, role: "customer", authorId: req.user._id, body: req.body.body });
  const full = await getInboxMessage(own._id);
  if (full) sendCustomerReplyNotice(full, reply).catch(() => {});

  const message = await getUserMessage(req.user._id, own._id);
  return res.status(201).json(new ApiResponse(201, message, "Reply sent"));
});

// Support chat (floating chat widget). One conversation at a time: the
// shopper's most recent one. Same tables, same admin inbox.

// Emails to the store are grouped: a chat message only sends one when the
// shopper's previous message is older than this, or the store answered since.
export const CHAT_NOTIFY_GAP_MS = 10 * 60 * 1000;

const shouldNotifyStore = (conversation) => {
  const last = conversation.replies[conversation.replies.length - 1];
  if (last?.from === "store") return true;
  const lastFromShopper = last ? last.createdAt : conversation.createdAt;
  return Date.now() - new Date(lastFromShopper).getTime() > CHAT_NOTIFY_GAP_MS;
};

// GET /api/v1/contact/chat?read=1
// { conversation | null, unread, setupNeeded }. read=1 (the panel is open)
// marks the store's replies in that conversation read.
const getChat = asyncHandler(async (req, res) => {
  try {
    let conversation = await getLatestUserConversation(req.user._id);
    const wantsRead = first(req.query.read) === "1";
    if (conversation && wantsRead && conversation.unreadReplies > 0 && !isDemoUser(req.user)) {
      await markRepliesRead(conversation._id, "customer");
      conversation = await getUserMessage(req.user._id, conversation._id);
    }
    const unread = await countUserUnreadReplies(req.user._id);
    return res
      .status(200)
      .json(new ApiResponse(200, { conversation, unread, setupNeeded: false }, "Chat fetched"));
  } catch (error) {
    if (!(error instanceof InboxSetupError)) throw error;
    return res
      .status(200)
      .json(new ApiResponse(200, { conversation: null, unread: 0, setupNeeded: true }, "Chat isn't available yet"));
  }
});

// POST /api/v1/contact/chat  { body }
// Adds to the latest conversation, or starts one. The demo admin is refused
// by verifyJWT (read-only).
const sendChatMessage = asyncHandler(async (req, res) => {
  const body = req.body.body;
  const latest = await getLatestUserConversation(req.user._id);

  if (!latest) {
    const saved = await createChatConversation({ user: req.user, body });
    // Only the store is emailed: the shopper sees the conversation in the chat.
    sendChatStartedNotice(saved).catch(() => {});
    const conversation = await getUserMessage(req.user._id, saved.id);
    return res.status(201).json(new ApiResponse(201, { conversation, started: true }, "Message sent"));
  }

  const notify = shouldNotifyStore(latest);
  const reply = await addReply({ messageId: latest._id, role: "customer", authorId: req.user._id, body });
  if (notify) {
    const full = await getInboxMessage(latest._id);
    if (full) sendCustomerReplyNotice(full, reply).catch(() => {});
  }
  const conversation = await getUserMessage(req.user._id, latest._id);
  return res.status(201).json(new ApiResponse(201, { conversation, started: false }, "Message sent"));
});

export {
  getChat,
  sendChatMessage,
  sendContactMessage,
  listMessages,
  unreadCount,
  getMessage,
  replyToMessage,
  updateMessage,
  deleteMessage,
  myMessages,
  myUnreadCount,
  myMessage,
  replyToMine,
};
