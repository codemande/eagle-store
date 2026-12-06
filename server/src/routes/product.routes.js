import express from "express";
import { createProduct, deleteProduct, getAllProducts, getSingleProduct, updateProduct } from "../controllers/product.controller.js";
import { verifyJWT, verifyAdmin } from "../middlewares/auth.middleware.js";

const router = express.Router();

// Public routes: anyone can browse products.
router.get("/", getAllProducts);
router.get("/:slug", getSingleProduct);

// Admin-only routes: the user must be logged in (accessToken cookie or
// Bearer token) AND have role "admin". Not logged in -> 401, not admin -> 403.
// To make an account admin, see supabase/make-admin.sql.
router.post("/", verifyJWT, verifyAdmin, createProduct);
router.put("/:id", verifyJWT, verifyAdmin, updateProduct);
router.patch("/:id", verifyJWT, verifyAdmin, updateProduct);
router.delete("/:id", verifyJWT, verifyAdmin, deleteProduct);

export default router;
