import {
  listReviews,
  findUserReview,
  findReviewRow,
  createReview as insertReview,
  updateReview as saveReview,
  deleteReview as removeReview,
  productExists,
} from "../models/review.models.js";
import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";

// GET /api/v1/reviews?productId=...&page=1  (public)
// Newest reviews first, 10 per page, plus the rating summary.
const getReviews = asyncHandler(async (req, res) => {
  const { productId } = req.query;
  const page = Number(req.query.page) || 1;
  const result = await listReviews(productId, { page });
  return res.status(200).json(new ApiResponse(200, result, "Reviews fetched successfully"));
});

// GET /api/v1/reviews/mine?productId=...  (logged in)
// The shopper's own review of a product, or null.
const getMyReview = asyncHandler(async (req, res) => {
  const review = await findUserReview(req.query.productId, req.user);
  return res.status(200).json(new ApiResponse(200, review, review ? "Your review" : "No review yet"));
});

// POST /api/v1/reviews  { productId, rating, body }  (logged in, one per product)
const createReview = asyncHandler(async (req, res) => {
  const { productId, rating, body } = req.body;
  if (!(await productExists(productId))) throw new ApiError(404, "Product not found");

  const review = await insertReview({ productId, user: req.user, rating, body });
  return res.status(201).json(new ApiResponse(201, review, "Thanks! Your review is live."));
});

// PATCH /api/v1/reviews/:id  { rating?, body? }  (the review's author only)
const updateReview = asyncHandler(async (req, res) => {
  const row = await findReviewRow(req.params.id);
  // Someone else's review looks the same as a missing one.
  if (!row || row.user_id !== req.user._id) throw new ApiError(404, "Review not found");

  const { rating, body } = req.body;
  if (rating === undefined && body === undefined) throw new ApiError(400, "Nothing to update");

  const review = await saveReview(row, { rating, body }, req.user);
  if (!review) throw new ApiError(404, "Review not found");
  return res.status(200).json(new ApiResponse(200, review, "Your review was updated"));
});

// DELETE /api/v1/reviews/:id  (the author, or any admin)
const deleteReview = asyncHandler(async (req, res) => {
  const row = await findReviewRow(req.params.id);
  const isAdmin = req.user.role === "admin";
  if (!row || (row.user_id !== req.user._id && !isAdmin)) throw new ApiError(404, "Review not found");

  await removeReview(row.id);
  const mine = row.user_id === req.user._id;
  return res
    .status(200)
    .json(new ApiResponse(200, {}, mine ? "Your review was deleted" : "Review deleted"));
});

export { getReviews, getMyReview, createReview, updateReview, deleteReview };
