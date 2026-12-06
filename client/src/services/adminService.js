import apiClient from "./apiClient";

// Calls used by the admin dashboard. Every one of them needs an admin login;
// the server checks the role on each request (not logged in: 401, not admin: 403).

const PRODUCTS = "/api/v1/products";
const ORDERS = "/api/v1/orders";

// Turns a failed request into an Error with the server's message, plus the
// per-field problems (for the product form) and the HTTP status.
const fail = (error, fallback) => {
  const data = error.response?.data;
  const err = new Error(data?.message || (error.response ? fallback : "Can't reach the server. Is it running?"));
  err.status = error.response?.status;
  err.fields = Object.assign({}, ...(Array.isArray(data?.errors) ? data.errors : []));
  throw err;
};

export const listProducts = async () => {
  try {
    const res = await apiClient.get(PRODUCTS);
    return res.data.data;
  } catch (error) {
    return fail(error, "Could not load products.");
  }
};

export const createProduct = async (fields) => {
  try {
    const res = await apiClient.post(PRODUCTS, fields);
    return res.data.data;
  } catch (error) {
    return fail(error, "Could not save the product.");
  }
};

export const updateProduct = async (id, fields) => {
  try {
    const res = await apiClient.put(`${PRODUCTS}/${id}`, fields);
    return res.data.data;
  } catch (error) {
    return fail(error, "Could not save the product.");
  }
};

export const deleteProduct = async (id) => {
  try {
    await apiClient.delete(`${PRODUCTS}/${id}`);
  } catch (error) {
    return fail(error, "Could not delete the product.");
  }
};

// Sends one photo to the server, which stores it in Supabase Storage.
// onProgress gets 0-100. Resolves to the photo's public URL.
export const uploadProductImage = async (file, onProgress) => {
  const form = new FormData();
  form.append("image", file);
  try {
    const res = await apiClient.post(`${PRODUCTS}/upload-image`, form, {
      onUploadProgress: (e) => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
      },
    });
    return res.data.data.url;
  } catch (error) {
    return fail(error, "Could not upload the photo.");
  }
};

export const listAllOrders = async () => {
  try {
    const res = await apiClient.get(`${ORDERS}/admin/all`);
    return res.data.data;
  } catch (error) {
    return fail(error, "Could not load orders.");
  }
};

export const updateOrderStatus = async (id, status) => {
  try {
    const res = await apiClient.patch(`${ORDERS}/${id}/status`, { status });
    return res.data.data;
  } catch (error) {
    return fail(error, "Could not change the order status.");
  }
};
