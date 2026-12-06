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

// Create Product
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

// Get all Products. Every option is optional:
//   ?search=term (or ?query=term)  name, description or category contains it
//   ?category=indoor|outdoor
//   ?minPrice=80&maxPrice=100       inclusive price range
//   ?sort=featured|newest|price-asc|price-desc|name|rating
// Unknown values are ignored. Each product includes rating: { average, count }.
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

  const before = await findProductById(id);
  if (!before) {
    throw new ApiError(404, "Product not found");
  }

  const product = await updateProductById(id, req.body);

  if (!product) {
    throw new ApiError(404, "Product not found");
  }

  // The photo was replaced: remove the old file from Supabase Storage.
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

// Delete product
const deleteProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const product = await deleteProductById(id);

  if (!product) {
    throw new ApiError(404, "Product not found");
  }

  // Past orders keep their own copy of the name and price, so only the photo
  // file is left to clean up.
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

// Upload a product photo (admin). multipart/form-data with one file in the
// "image" field. Returns { url } to put in the product's image field.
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
