import { Router } from "express";
import {
  getReviews,
  getMyReview,
  createReview,
  updateReview,
  deleteReview,
} from "../controllers/review.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { reviewLimiter } from "../middlewares/security.middleware.js";
import { validate } from "../middlewares/validator.middleware.js";
import {
  reviewValidator,
  reviewIdValidator,
  productIdQueryValidator,
} from "../validators/index.js";

const router = Router();

// Public: anyone can read reviews.
router.get("/", productIdQueryValidator(), validate, getReviews);

// Logged in (accessToken cookie).
router.get("/mine", verifyJWT, productIdQueryValidator(), validate, getMyReview);
router.post("/", verifyJWT, reviewLimiter, reviewValidator(), validate, createReview);
router.patch("/:id", verifyJWT, reviewLimiter, reviewIdValidator(), reviewValidator({ partial: true }), validate, updateReview);
// The author or an admin (checked in the controller).
router.delete("/:id", verifyJWT, reviewLimiter, reviewIdValidator(), validate, deleteReview);

export default router;
