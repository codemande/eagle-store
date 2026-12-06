import { supabase, fromRow, isInvalidId } from "../db/supabase.js";
import { ApiError } from "../utils/api-error.js";
import { loadRatings, ratingSummary } from "./product.models.js";

const TABLE = "reviews";
export const REVIEWS_PAGE_SIZE = 10;

// Order statuses that mean the shopper really bought the plant.
const BOUGHT_STATUSES = ["paid", "shipped", "delivered"];

const fail = (error, message = "Database error") => {
  if (error?.code === "PGRST205" || error?.code === "42P01") {
    throw new ApiError(
      503,
      "Reviews are not switched on yet. Run supabase/shop-features.sql in the Supabase SQL Editor."
    );
  }
  if (error?.code === "23505") {
    throw new ApiError(409, "You have already reviewed this plant. You can edit your review instead.");
  }
  if (error?.code === "23503") throw new ApiError(404, "Product not found");
  if (error?.code === "23514") throw new ApiError(400, "Your review must be 3 to 1,000 characters with a rating from 1 to 5");
  throw new ApiError(500, `${message}: ${error.message}`);
};

// "Jay Soma" -> "Jay S.": enough to feel personal, without showing full names.
export const displayName = (fullname) => {
  const parts = String(fullname || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Eagle Store shopper";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
};

// What the browser gets. user_id stays on the server.
const toReview = (row, author) => {
  const r = fromRow(row);
  return {
    _id: r.id,
    productId: r.productId,
    rating: r.rating,
    body: r.body,
    verifiedPurchase: Boolean(r.verifiedPurchase),
    author: displayName(author),
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    edited: Boolean(r.updatedAt && r.createdAt && new Date(r.updatedAt) - new Date(r.createdAt) > 60 * 1000),
  };
};

const authorsFor = async (rows) => {
  const ids = [...new Set(rows.map((r) => r.user_id))];
  if (ids.length === 0) return new Map();
  const { data, error } = await supabase.from("users").select("id, fullname").in("id", ids);
  if (error) fail(error, "Could not load reviewers");
  return new Map(data.map((u) => [u.id, u.fullname]));
};

export const productExists = async (productId) => {
  const { data, error } = await supabase.from("products").select("id").eq("id", productId).maybeSingle();
  if (error) {
    if (isInvalidId(error)) return false;
    fail(error, "Could not load the product");
  }
  return Boolean(data);
};

// One page of reviews (newest first) plus the rating summary for the product.
export const listReviews = async (productId, { page = 1 } = {}) => {
  const from = (page - 1) * REVIEWS_PAGE_SIZE;
  const { data, error, count } = await supabase
    .from(TABLE)
    .select("*", { count: "exact" })
    .eq("product_id", productId)
    .order("created_at", { ascending: false })
    .range(from, from + REVIEWS_PAGE_SIZE - 1);
  if (error) {
    if (isInvalidId(error)) return { reviews: [], summary: ratingSummary(null), page, total: 0, hasMore: false };
    fail(error, "Could not load reviews");
  }

  const authors = await authorsFor(data);
  const ratings = await loadRatings([productId]);
  const total = count ?? data.length;
  return {
    reviews: data.map((row) => toReview(row, authors.get(row.user_id))),
    summary: ratingSummary(ratings.get(productId)),
    page,
    total,
    hasMore: from + data.length < total,
  };
};

const findRow = async (column, value, extra = {}) => {
  let query = supabase.from(TABLE).select("*").eq(column, value);
  for (const [k, v] of Object.entries(extra)) query = query.eq(k, v);
  const { data, error } = await query.maybeSingle();
  if (error) {
    if (isInvalidId(error)) return null;
    fail(error, "Could not load the review");
  }
  return data;
};

export const findReviewRow = (id) => findRow("id", id);

export const findUserReview = async (productId, user) => {
  const row = await findRow("product_id", productId, { user_id: user._id });
  return row ? toReview(row, user.fullname) : null;
};

// True when the user has a paid (or later) order that contains the product.
export const hasBought = async (userId, productId) => {
  const { data: orders, error } = await supabase
    .from("orders")
    .select("id")
    .eq("user_id", userId)
    .in("status", BOUGHT_STATUSES);
  if (error || !orders?.length) return false;
  const { data: items, error: itemsError } = await supabase
    .from("order_items")
    .select("id")
    .eq("product_id", productId)
    .in("order_id", orders.map((o) => o.id))
    .limit(1);
  return !itemsError && items.length > 0;
};

export const createReview = async ({ productId, user, rating, body }) => {
  const verified = await hasBought(user._id, productId);
  const { data, error } = await supabase
    .from(TABLE)
    .insert({ product_id: productId, user_id: user._id, rating, body, verified_purchase: verified })
    .select("*")
    .single();
  if (error) fail(error, "Could not save your review");
  return toReview(data, user.fullname);
};

export const updateReview = async (row, { rating, body }, user) => {
  const fields = { updated_at: new Date().toISOString() };
  if (rating !== undefined) fields.rating = rating;
  if (body !== undefined) fields.body = body;
  // They may have bought it since writing the first version.
  if (!row.verified_purchase) fields.verified_purchase = await hasBought(row.user_id, row.product_id);

  const { data, error } = await supabase
    .from(TABLE)
    .update(fields)
    .eq("id", row.id)
    .select("*")
    .maybeSingle();
  if (error) fail(error, "Could not update your review");
  if (!data) return null;
  return toReview(data, user.fullname);
};

export const deleteReview = async (id) => {
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  if (error) fail(error, "Could not delete the review");
};
