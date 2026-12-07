import { supabase, fromRow, isInvalidId } from "../db/supabase.js";
import { ApiError } from "../utils/api-error.js";

// Only these columns ever leave the server: no password hash, tokens or address.
const LIST_COLUMNS = "id, email, fullname, phone, role, is_email_verified, created_at";

// Only plain shopper accounts can be deleted. Admins and the demo admin are protected.
export const DELETABLE_ROLE = "user";

export const MIGRATION_FILE = "supabase/delete-users.sql";

const isMissingTable = (error) => error?.code === "PGRST205" || error?.code === "42P01";

// Older databases: orders.user_id is NOT NULL / ON DELETE RESTRICT until the migration runs.
const needsMigration = (error) => ["23502", "23503", "23514"].includes(error?.code);

const fail = (error, message) => {
  throw new ApiError(500, `${message}: ${error.message}`);
};

const toListedUser = (row, orderCounts) => {
  const user = fromRow(row);
  return {
    _id: user._id,
    fullname: user.fullname,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isEmailVerified: !!user.isEmailVerified,
    createdAt: user.createdAt,
    orderCount: orderCounts ? orderCounts.get(row.id) || 0 : null,
  };
};

const loadOrderCounts = async () => {
  const { data, error } = await supabase.from("orders").select("user_id").not("user_id", "is", null);
  if (error) {
    if (isMissingTable(error)) return new Map();
    return null;
  }
  const counts = new Map();
  for (const { user_id: id } of data) counts.set(id, (counts.get(id) || 0) + 1);
  return counts;
};

export const listUsersForAdmin = async () => {
  const { data, error } = await supabase
    .from("users")
    .select(LIST_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) fail(error, "Could not load users");
  const counts = await loadOrderCounts();
  return data.map((row) => toListedUser(row, counts));
};

export const findUserForAdmin = async (id) => {
  const { data, error } = await supabase.from("users").select(LIST_COLUMNS).eq("id", id).maybeSingle();
  if (error) {
    if (isInvalidId(error)) return null;
    fail(error, "Could not load the user");
  }
  return data ? toListedUser(data, null) : null;
};

// Run a cleanup step; a table that doesn't exist yet has nothing to clean.
const step = async (query, message) => {
  const { error } = await query;
  if (error && !isMissingTable(error)) fail(error, message);
};

// Orders are the store's sales records, so they are kept and only unlinked
// (each order keeps its own copy of the customer's name, email and address).
// Contact messages stay in the inbox the same way. Reviews and the wishlist
// belong to the person, so they go with the account.
// supabase-js has no transactions: the step that can fail on an old schema
// (unlinking orders) runs first, before anything is deleted.
export const deleteUserAndData = async (id) => {
  const { data: hasOrders, error: lookupError } = await supabase
    .from("orders")
    .select("id")
    .eq("user_id", id)
    .limit(1);
  if (lookupError && !isMissingTable(lookupError)) fail(lookupError, "Could not load the customer's orders");

  const { error: ordersError } = hasOrders?.length
    ? await supabase.from("orders").update({ user_id: null }).eq("user_id", id)
    : { error: null };
  if (ordersError && !isMissingTable(ordersError)) {
    if (needsMigration(ordersError)) {
      const error = new ApiError(
        409,
        `This customer has orders, and the database needs a quick update before accounts with orders can be deleted. Run ${MIGRATION_FILE} in the Supabase SQL Editor, then try again.`
      );
      error.code = "MIGRATION_NEEDED";
      throw error;
    }
    fail(ordersError, "Could not unlink the customer's orders");
  }

  await step(supabase.from("contact_messages").update({ user_id: null }).eq("user_id", id), "Could not unlink the customer's messages");
  await step(supabase.from("contact_replies").update({ author_id: null }).eq("author_id", id), "Could not unlink the customer's replies");
  await step(supabase.from("wishlist_items").delete().eq("user_id", id), "Could not delete the customer's wishlist");
  await step(supabase.from("reviews").delete().eq("user_id", id), "Could not delete the customer's reviews");

  const { data, error } = await supabase
    .from("users")
    .delete()
    .eq("id", id)
    .eq("role", DELETABLE_ROLE)
    .select("id");
  if (error) {
    if (needsMigration(error)) {
      const migration = new ApiError(409, `Run ${MIGRATION_FILE} in the Supabase SQL Editor, then try again.`);
      migration.code = "MIGRATION_NEEDED";
      throw migration;
    }
    fail(error, "Could not delete the user");
  }
  return Array.isArray(data) && data.length > 0;
};
