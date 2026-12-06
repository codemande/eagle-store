import apiClient from "./apiClient";

// Get all products. Pass a search term to get only matching products.
const getProducts = async (search = "") => {
  try {
    const term = search.trim();
    const res = await apiClient.get("/api/v1/products", {
      params: term ? { search: term } : {},
    });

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