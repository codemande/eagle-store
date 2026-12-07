import { listWishlist, addToWishlist, removeFromWishlist } from "../models/wishlist.models.js";
import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";

// Every response is the full wishlist: { productIds }, newest first.
const reply = (res, status, productIds, message) =>
  res.status(status).json(new ApiResponse(status, { productIds }, message));

// GET /api/v1/wishlist
const getWishlist = asyncHandler(async (req, res) => {
  return reply(res, 200, await listWishlist(req.user._id), "Wishlist fetched successfully");
});

// POST /api/v1/wishlist
const addItem = asyncHandler(async (req, res) => {
  const { productId } = req.body;
  const productIds = await addToWishlist(req.user._id, [productId]);
  if (!productIds.includes(productId)) throw new ApiError(404, "Product not found");
  return reply(res, 200, productIds, "Saved to your wishlist");
});

// POST /api/v1/wishlist/merge (guest items after login)
const mergeItems = asyncHandler(async (req, res) => {
  const productIds = await addToWishlist(req.user._id, req.body.productIds);
  return reply(res, 200, productIds, "Wishlist merged");
});

// DELETE /api/v1/wishlist/:productId
const removeItem = asyncHandler(async (req, res) => {
  const productIds = await removeFromWishlist(req.user._id, req.params.productId);
  return reply(res, 200, productIds, "Removed from your wishlist");
});

export { getWishlist, addItem, mergeItems, removeItem };
