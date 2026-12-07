import {
  listProducts,
  parseProductQuery,
  findProductBySlug,
  createProduct as insertProduct,
  findProductById,
  updateProductById,
  deleteProductById,
} from "../models/product.models.js";
import { uploadProductImage, deleteProductImage } from "../utils/storage.js";
import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";

const createProduct = asyncHandler(async (req, res) => {
  const { name, description, price, image, category, stock, isFeatured, trackStock } = req.body;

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
    trackStock,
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

// Query: search (or query), category, minPrice, maxPrice, sort.
// Unknown values are ignored.
const getAllProducts = asyncHandler(async(req, res) => {
  const products = await listProducts(parseProductQuery(req.query));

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

const updateProduct = asyncHandler(async(req, res) => {
  const { id } = req.params;

  const before = await findProductById(id);
  if (!before) {
    throw new ApiError(404, "Product not found");
  }

  const product = await updateProductById(id, req.body);

  if (!product) {
    throw new ApiError(404, "Product not found");
  }

  // Remove the replaced image from storage.
  if (before.image && before.image !== product.image) {
    await deleteProductImage(before.image);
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

const deleteProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const product = await deleteProductById(id);

  if (!product) {
    throw new ApiError(404, "Product not found");
  }

  // Orders keep a snapshot of name and price, so only the image needs cleanup.
  await deleteProductImage(product.image);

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

// Expects multipart/form-data with an "image" file. Returns { url }.
const uploadImage = asyncHandler(async (req, res) => {
  const { url } = await uploadProductImage(req.file);
  return res
    .status(201)
    .json(new ApiResponse(201, { url }, "Photo uploaded"));
});

export{
  uploadImage,
  createProduct,
  getAllProducts,
  getSingleProduct,
  updateProduct,
  deleteProduct,
}
