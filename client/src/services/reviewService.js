import apiClient from "./apiClient";

const BASE = "/api/v1/reviews";

// Errors carry the server's message (ready to show) and the HTTP status.
const fail = (error, fallback) => {
  const err = new Error(error.response?.data?.message || fallback);
  err.status = error.response?.status;
  return err;
};

// { reviews, summary: { average, count, breakdown }, page, total, hasMore }
export async function getReviews(productId, page = 1) {
  try {
    const res = await apiClient.get(BASE, { params: { productId, page } });
    return res.data.data;
  } catch (error) {
    throw fail(error, "Could not load reviews. Please try again.");
  }
}

// The logged-in shopper's own review of this product, or null.
export async function getMyReview(productId) {
  try {
    const res = await apiClient.get(`${BASE}/mine`, { params: { productId } });
    return res.data.data;
  } catch (error) {
    throw fail(error, "Could not load your review.");
  }
}

export async function createReview({ productId, rating, body }) {
  try {
    const res = await apiClient.post(BASE, { productId, rating, body });
    return { review: res.data.data, message: res.data.message };
  } catch (error) {
    throw fail(error, "Could not save your review. Please try again.");
  }
}

export async function updateReview(id, { rating, body }) {
  try {
    const res = await apiClient.patch(`${BASE}/${id}`, { rating, body });
    return { review: res.data.data, message: res.data.message };
  } catch (error) {
    throw fail(error, "Could not update your review. Please try again.");
  }
}

export async function deleteReview(id) {
  try {
    const res = await apiClient.delete(`${BASE}/${id}`);
    return res.data.message;
  } catch (error) {
    throw fail(error, "Could not delete the review. Please try again.");
  }
}
