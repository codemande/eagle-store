import { supabase } from "../db/supabase.js";
import { ApiError } from "../utils/api-error.js";

const TABLE = "wishlist_items";
// A wishlist bigger than this is almost certainly a script, not a shopper.
export const WISHLIST_MAX = 200;

const fail = (error, message = "Database error") => {
  if (error?.code === "PGRST205" || error?.code === "42P01") {
    throw new ApiError(
      503,
      "The wishlist is not switched on yet. Run supabase/shop-features.sql in the Supabase SQL Editor."
    );
  }
  if (error?.code === "23503") throw new ApiError(404, "Product not found");
  throw new ApiError(500, `${message}: ${error.message}`);
};

// The user's saved product ids, newest first.
export const listWishlist = async (userId) => {
  const { data, error } = await supabase
    .from(TABLE)
    .select("product_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(WISHLIST_MAX);
  if (error) fail(error, "Could not load your wishlist");
  return data.map((row) => row.product_id);
};

// Adds products (ignores ones already saved and ids that are not products).
export const addToWishlist = async (userId, productIds) => {
  const unique = [...new Set(productIds)];
  if (unique.length === 0) return listWishlist(userId);

  // Only real products: an old guest wishlist may hold deleted ones.
  const { data: products, error: productError } = await supabase
    .from("products")
    .select("id")
    .in("id", unique);
  if (productError) fail(productError, "Could not load products");
  const valid = unique.filter((id) => products.some((p) => p.id === id));

  const current = await listWishlist(userId);
  const toAdd = valid.filter((id) => !current.includes(id));
  if (current.length + toAdd.length > WISHLIST_MAX) {
    throw new ApiError(400, `Your wishlist is full (${WISHLIST_MAX} plants). Remove some to add more.`);
  }

  if (toAdd.length > 0) {
    const { error } = await supabase
      .from(TABLE)
      .upsert(
        toAdd.map((id) => ({ user_id: userId, product_id: id })),
        { onConflict: "user_id,product_id", ignoreDuplicates: true }
      );
    if (error) fail(error, "Could not save to your wishlist");
  }
  return listWishlist(userId);
};

export const removeFromWishlist = async (userId, productId) => {
  const { error } = await supabase
    .from(TABLE)
    .delete()
    .eq("user_id", userId)
    .eq("product_id", productId);
  if (error) fail(error, "Could not update your wishlist");
  return listWishlist(userId);
};
