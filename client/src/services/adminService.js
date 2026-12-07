import apiClient from "./apiClient";


const PRODUCTS = "/api/v1/products";
const ORDERS = "/api/v1/orders";
const USERS = "/api/v1/admin/users";

// Error with the server message, field errors and HTTP status.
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

// onProgress receives 0-100. Resolves to the public image URL.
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

// Real admins only (the server refuses the demo admin).
export const listUsers = async () => {
  try {
    const res = await apiClient.get(USERS);
    return res.data.data.users;
  } catch (error) {
    return fail(error, "Could not load users.");
  }
};

export const deleteUser = async (id) => {
  try {
    await apiClient.delete(`${USERS}/${id}`);
  } catch (error) {
    return fail(error, "Could not delete the user.");
  }
};
