import { supabase, fromRow } from "../db/supabase.js";
import { ApiError } from "../utils/api-error.js";

// contact_messages: RLS on with no policies, so only the server key has access.
const TABLE = "contact_messages";
const REPLIES = "contact_replies";

const SETUP_HINT = "Run supabase/contact-inbox.sql in the Supabase SQL Editor.";

const isMissingTable = (error) => error?.code === "PGRST205" || error?.code === "42P01";
// 42703: unknown column in a filter. PGRST204: unknown column in a write.
const isMissingColumn = (error) => error?.code === "42703" || error?.code === "PGRST204";

const fail = (error) => {
  if (isMissingTable(error)) {
    console.error(` ❌ The contact_messages table is missing. ${SETUP_HINT}`);
    throw new ApiError(503, "The contact form is not available right now. Please email us instead.");
  }
  throw new ApiError(500, `Could not save your message: ${error.message}`);
};

// Thrown when the table or the read_at / archived_at columns are missing.
export class InboxSetupError extends ApiError {
  constructor() {
    super(503, `The inbox needs a one-time database update. ${SETUP_HINT}`);
    this.code = "INBOX_SETUP_NEEDED";
  }
}

const inboxFail = (error, what) => {
  if (isMissingTable(error) || isMissingColumn(error)) {
    console.error(` ❌ The admin inbox needs a database update. ${SETUP_HINT}`);
    throw new InboxSetupError();
  }
  throw new ApiError(500, `${what}: ${error.message}`);
};

// userId: the logged-in sender, so the conversation shows in their Inbox.
export const createContactMessage = async ({ name, email, phone, message, userId }) => {
  const row = { name, email, phone: phone || null, message };
  if (userId) row.user_id = userId;
  let { data, error } = await supabase
    .from(TABLE)
    .insert(row)
    .select("*")
    .single();
  // Before contact-inbox.sql there is no user_id column: still save the message.
  if (error && userId && isMissingColumn(error)) {
    delete row.user_id;
    ({ data, error } = await supabase
      .from(TABLE)
      .insert(row)
      .select("*")
      .single());
  }
  if (error) fail(error);
  return fromRow(data);
};

// Admin inbox

export const INBOX_VIEWS = ["inbox", "unread", "read", "archived"];
export const INBOX_PAGE_SIZE = 20;

const toMessage = (row) => ({
  _id: row.id,
  name: row.name,
  email: row.email,
  phone: row.phone || null,
  message: row.message,
  createdAt: row.created_at,
  readAt: row.read_at || null,
  archivedAt: row.archived_at || null,
  // The sender has an account, so replies also show in their Inbox.
  hasAccount: !!row.user_id,
});

const toReply = (row) => ({
  _id: row.id,
  from: row.author_role === "admin" ? "store" : "customer",
  body: row.body,
  createdAt: row.created_at,
  readAt: row.read_at || null,
});

// message id -> replies, oldest first.
const repliesFor = async (messageIds) => {
  const map = new Map(messageIds.map((id) => [id, []]));
  if (messageIds.length === 0) return map;
  const { data, error } = await supabase
    .from(REPLIES)
    .select("*")
    .in("message_id", messageIds)
    .order("created_at", { ascending: true });
  if (error) inboxFail(error, "Could not load replies");
  for (const row of data) map.get(row.message_id)?.push(row);
  return map;
};

// Summary for list rows: how many replies and who wrote the last one.
const withReplySummary = async (messages) => {
  const replies = await repliesFor(messages.map((m) => m._id));
  return messages.map((m) => {
    const list = replies.get(m._id) || [];
    const last = list[list.length - 1];
    return { ...m, replyCount: list.length, lastReplyFrom: last ? toReply(last).from : null, lastReplyAt: last?.created_at || null };
  });
};

// Letters, digits, spaces and the characters of an email address. Anything
// else could break the PostgREST filter syntax.
export const cleanInboxSearch = (raw) =>
  String(raw ?? "")
    .replace(/[^\p{L}\p{N}\s'@._+-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);

const applyView = (query, view) => {
  if (view === "archived") return query.not("archived_at", "is", null);
  query = query.is("archived_at", null);
  if (view === "unread") return query.is("read_at", null);
  if (view === "read") return query.not("read_at", "is", null);
  return query;
};

const countView = async (view) => {
  const { count, error } = await applyView(
    supabase.from(TABLE).select("id", { count: "exact", head: true }),
    view
  );
  if (error) inboxFail(error, "Could not count messages");
  return count ?? 0;
};

export const countInboxMessages = async () => {
  const [inbox, unread, archived] = await Promise.all(["inbox", "unread", "archived"].map(countView));
  return { inbox, unread, archived };
};

export const countUnreadMessages = () => countView("unread");

export const listInboxMessages = async ({ view = "inbox", search = "", page = 1, pageSize = INBOX_PAGE_SIZE } = {}) => {
  let query = applyView(supabase.from(TABLE).select("*", { count: "exact" }), view);

  const term = cleanInboxSearch(search);
  if (term) {
    // Quoted to preserve spaces.
    const pattern = `"%${term}%"`;
    query = query.or(`name.ilike.${pattern},email.ilike.${pattern},message.ilike.${pattern}`);
  }

  const from = (page - 1) * pageSize;
  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .range(from, from + pageSize - 1);
  if (error) inboxFail(error, "Could not load messages");

  const total = count ?? data.length;
  return {
    messages: await withReplySummary(data.map(toMessage)),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
};

const findRow = async (id) => {
  const { data, error } = await supabase.from(TABLE).select("*").eq("id", id).maybeSingle();
  if (error) {
    if (error.code === "22P02") return null;
    inboxFail(error, "Could not load the message");
  }
  return data;
};

export const getInboxMessage = async (id) => {
  const row = await findRow(id);
  return row ? toMessage(row) : null;
};

// The message with its replies, oldest first.
export const getInboxThread = async (id) => {
  const message = await getInboxMessage(id);
  if (!message) return null;
  const replies = await repliesFor([id]);
  return { ...message, replies: (replies.get(id) || []).map(toReply) };
};

// Marks the other side's replies read. role: who is reading ("admin" | "customer").
export const markRepliesRead = async (messageId, reader) => {
  const { error } = await supabase
    .from(REPLIES)
    .update({ read_at: new Date().toISOString() })
    .eq("message_id", messageId)
    .eq("author_role", reader === "admin" ? "customer" : "admin")
    .is("read_at", null);
  if (error) inboxFail(error, "Could not update replies");
};

// role: "admin" | "customer". A customer reply puts the conversation back in
// the admin's inbox as unread; an admin reply marks it read.
export const addReply = async ({ messageId, role, authorId, body }) => {
  const { data, error } = await supabase
    .from(REPLIES)
    .insert({ message_id: messageId, author_role: role, author_id: authorId || null, body })
    .select("*")
    .single();
  if (error) inboxFail(error, "Could not save the reply");

  const changes = role === "customer"
    ? { read_at: null, archived_at: null }
    : { read_at: new Date().toISOString() };
  const { error: updateError } = await supabase.from(TABLE).update(changes).eq("id", messageId);
  if (updateError) inboxFail(updateError, "Could not update the message");
  return toReply(data);
};

// Shopper side: only messages sent while logged in to this account.

const toOwnMessage = (row, replies) => {
  const list = replies.map(toReply);
  const last = list[list.length - 1];
  return {
    _id: row.id,
    message: row.message,
    createdAt: row.created_at,
    // When the store opened it.
    seenAt: row.read_at || null,
    replies: list,
    unreadReplies: list.filter((r) => r.from === "store" && !r.readAt).length,
    lastActivityAt: last?.createdAt || row.created_at,
  };
};

export const listUserMessages = async (userId) => {
  const { data, error } = await supabase
    .from(TABLE)
    .select("id, message, created_at, read_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) inboxFail(error, "Could not load your messages");
  const replies = await repliesFor(data.map((r) => r.id));
  return data
    .map((row) => toOwnMessage(row, replies.get(row.id) || []))
    .sort((a, b) => (a.lastActivityAt < b.lastActivityAt ? 1 : -1));
};

export const getUserMessage = async (userId, id) => {
  const { data, error } = await supabase
    .from(TABLE)
    .select("id, message, created_at, read_at")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    if (error.code === "22P02") return null;
    inboxFail(error, "Could not load the message");
  }
  if (!data) return null;
  const replies = await repliesFor([id]);
  return toOwnMessage(data, replies.get(id) || []);
};

export const countUserUnreadReplies = async (userId) => {
  const { data, error } = await supabase.from(TABLE).select("id").eq("user_id", userId);
  if (error) inboxFail(error, "Could not count replies");
  if (data.length === 0) return 0;
  const { count, error: countError } = await supabase
    .from(REPLIES)
    .select("id", { count: "exact", head: true })
    .in("message_id", data.map((r) => r.id))
    .eq("author_role", "admin")
    .is("read_at", null);
  if (countError) inboxFail(countError, "Could not count replies");
  return count ?? 0;
};

// read / archived: true, false or undefined (leave as is). Archiving also
// marks the message read, since an archived message has been dealt with.
export const updateInboxMessage = async (id, { read, archived } = {}) => {
  const row = await findRow(id);
  if (!row) return null;

  const now = new Date().toISOString();
  const changes = {};
  if (read === true && !row.read_at) changes.read_at = now;
  if (read === false && row.read_at) changes.read_at = null;
  if (archived === true && !row.archived_at) {
    changes.archived_at = now;
    if (!row.read_at && read !== false) changes.read_at = now;
  }
  if (archived === false && row.archived_at) changes.archived_at = null;

  if (Object.keys(changes).length === 0) return toMessage(row);

  const { data, error } = await supabase
    .from(TABLE)
    .update(changes)
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) inboxFail(error, "Could not update the message");
  return data ? toMessage(data) : null;
};

export const deleteInboxMessage = async (id) => {
  const { data, error } = await supabase.from(TABLE).delete().eq("id", id).select("id");
  if (error) {
    if (error.code === "22P02") return false;
    inboxFail(error, "Could not delete the message");
  }
  return Array.isArray(data) && data.length > 0;
};

// Support chat: the floating chat widget shows one conversation, the shopper's
// most recent one, using the same tables as the Inbox.

// The newest conversation (by last activity), or null.
export const getLatestUserConversation = async (userId) => {
  const list = await listUserMessages(userId);
  return list[0] || null;
};

// 23514: a check constraint failed. Before support-chat.sql, a first message
// must be at least 10 characters.
const isCheckViolation = (error) => error?.code === "23514";

// Starts a new conversation from the chat box. Name and email come from the
// account, so the admin inbox and the reply emails work as usual.
export const createChatConversation = async ({ user, body }) => {
  const rawName = String(user.fullname || user.username || "").trim();
  const name = rawName.length >= 2 ? rawName.slice(0, 100) : "Eagle Store shopper";
  const { data, error } = await supabase
    .from(TABLE)
    .insert({ name, email: user.email, phone: null, message: body, user_id: user._id })
    .select("*")
    .single();
  if (error) {
    if (isCheckViolation(error)) {
      console.error(" ❌ Short chat messages need a database update. Run supabase/support-chat.sql in the Supabase SQL Editor.");
      throw new ApiError(422, "Please write at least 10 characters to start a conversation.");
    }
    inboxFail(error, "Could not start the conversation");
  }
  return fromRow(data);
};
