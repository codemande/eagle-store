import apiClient from "./apiClient";

const BASE = "/api/v1/wishlist";

const fail = (error, fallback) => {
  const err = new Error(error.response?.data?.message || fallback);
  err.status = error.response?.status;
  return err;
};

// Every call answers with the whole wishlist: an array of product ids.
const ids = (res) => res.data.data.productIds;

export async function fetchWishlist() {
  try {
    return ids(await apiClient.get(BASE));
  } catch (error) {
    throw fail(error, "Could not load your wishlist.");
  }
}

export async function addWishlistItem(productId) {
  try {
    return ids(await apiClient.post(BASE, { productId }));
  } catch (error) {
    throw fail(error, "Could not save to your wishlist.");
  }
}

export async function removeWishlistItem(productId) {
  try {
    return ids(await apiClient.delete(`${BASE}/${productId}`));
  } catch (error) {
    throw fail(error, "Could not update your wishlist.");
  }
}

// After login: move plants saved on this device into the account.
export async function mergeWishlist(productIds) {
  try {
    return ids(await apiClient.post(`${BASE}/merge`, { productIds }));
  } catch (error) {
    throw fail(error, "Could not move your saved plants to your account.");
  }
}
