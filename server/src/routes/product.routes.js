import express from "express";
import {
  createProduct,
  deleteProduct,
  getAllProducts,
  getSingleProduct,
  updateProduct,
  uploadImage,
} from "../controllers/product.controller.js";
import { verifyJWT, verifyAdmin } from "../middlewares/auth.middleware.js";
import { uploadSingleImage } from "../middlewares/upload.middleware.js";
import { uploadLimiter } from "../middlewares/security.middleware.js";
import { validate } from "../middlewares/validator.middleware.js";
import { productValidator, productIdValidator } from "../validators/index.js";

const router = express.Router();

// Public routes: anyone can browse products.
router.get("/", getAllProducts);
router.get("/:slug", getSingleProduct);

// Admin-only routes: the user must be logged in (accessToken cookie) AND
// have role "admin". Not logged in -> 401, not admin -> 403.
// To make an account admin, see supabase/make-admin.sql.
const adminOnly = [verifyJWT, verifyAdmin];

// Photo upload to Supabase Storage (JPG, PNG or WebP, max 5 MB).
router.post("/upload-image", ...adminOnly, uploadLimiter, uploadSingleImage, uploadImage);

router.post("/", ...adminOnly, productValidator(), validate, createProduct);
router.put("/:id", ...adminOnly, productIdValidator(), productValidator({ partial: true }), validate, updateProduct);
router.patch("/:id", ...adminOnly, productIdValidator(), productValidator({ partial: true }), validate, updateProduct);
router.delete("/:id", ...adminOnly, productIdValidator(), validate, deleteProduct);

export default router;
