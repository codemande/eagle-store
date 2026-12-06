import apiClient from "./apiClient";

// Get products. Accepts a search term (old style) or an options object:
//   { search, category, sort, minPrice, maxPrice }
// Empty options are left out. Each product includes rating: { average, count }.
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

// Get single product by slug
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
