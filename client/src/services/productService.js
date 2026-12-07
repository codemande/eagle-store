import apiClient from "./apiClient";

// Accepts a search string or { search, category, sort, minPrice, maxPrice }.
const getProducts = async (options = "") => {
  try {
    const opts = typeof options === "string" ? { search: options } : options || {};
    const params = {};
    for (const [key, value] of Object.entries(opts)) {
      if (value === undefined || value === null) continue;
      const v = typeof value === "string" ? value.trim() : value;
      if (v !== "") params[key] = v;
    }
    const res = await apiClient.get("/api/v1/products", { params });

    return res.data.data;
  } catch (error) {
    throw error.response?.data?.message || error.message;
  }
};

const getProductBySlug = async (slug) => {
  try {
    const res = await apiClient.get(`/api/v1/products/${slug}`);
    return res.data.data;
  } catch (error) {
    throw error.response?.data?.message || error.message;
  }
};

export{
  getProducts,
  getProductBySlug,
}
