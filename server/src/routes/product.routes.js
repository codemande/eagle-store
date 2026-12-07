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

// Public
router.get("/", getAllProducts);
router.get("/:slug", getSingleProduct);

// Admin only (401 if not logged in, 403 if not admin). See supabase/make-admin.sql.
const adminOnly = [verifyJWT, verifyAdmin];

// JPG, PNG or WebP, max 5 MB
router.post("/upload-image", ...adminOnly, uploadLimiter, uploadSingleImage, uploadImage);

router.post("/", ...adminOnly, productValidator(), validate, createProduct);
router.put("/:id", ...adminOnly, productIdValidator(), productValidator({ partial: true }), validate, updateProduct);
router.patch("/:id", ...adminOnly, productIdValidator(), productValidator({ partial: true }), validate, updateProduct);
router.delete("/:id", ...adminOnly, productIdValidator(), validate, deleteProduct);

export default router;
