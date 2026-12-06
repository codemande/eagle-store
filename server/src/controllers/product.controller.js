import {
  listProducts,
  findProductBySlug,
  createProduct as insertProduct,
  updateProductById,
  deleteProductById,
} from "../models/product.models.js";
import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";

// Create Product
const createProduct = asyncHandler(async (req, res) => {
  const { name, description, price, image, category, stock, isFeatured } = req.body;

  if(!name || price === undefined || price === null || price === "") {
    throw new ApiError(400, "Name and Price are required");
  }

  const product = await insertProduct({
    name,
    description,
    price,
    image,
    category,
    stock,
    isFeatured,
  });

  return res
    .status(201)
    .json(
      new ApiResponse(
        201,
        product,
        "Product created successfully"
      )
    );
});

// Get all Products. Optional ?search=term (or ?query=term) filters by
// name, description or category, case-insensitive.
const getAllProducts = asyncHandler(async(req, res) => {
  const raw = req.query.search ?? req.query.query ?? "";
  const search = Array.isArray(raw) ? raw[0] : raw;
  const products = await listProducts({ search });

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        products,
        "Products fetched successfully"
      )
    );
});

// Get single product by slug
const getSingleProduct = asyncHandler(async(req, res) => {
  const { slug } = req.params;

  const product = await findProductBySlug(slug);

  if(!product) {
    throw new ApiError(404, "Product not found");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        product,
        "Product fetched successfully"
      )
    )
})

// Update Product
const updateProduct = asyncHandler(async(req, res) => {
  const { id } = req.params;

  const product = await updateProductById(id, req.body);

  if (!product) {
    throw new ApiError(404, "Product not found");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        product,
        "Product updated successfully"
      )
    );
});

// Delete product
const deleteProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const product = await deleteProductById(id);

  if (!product) {
    throw new ApiError(404, "Product not found");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        {},
        "Product deleted successfully"
      )
    );
});

export{
  createProduct,
  getAllProducts,
  getSingleProduct,
  updateProduct,
  deleteProduct,
}
