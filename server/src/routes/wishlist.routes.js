import { Router } from "express";
import { getWishlist, addItem, mergeItems, removeItem } from "../controllers/wishlist.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { wishlistLimiter } from "../middlewares/security.middleware.js";
import { validate } from "../middlewares/validator.middleware.js";
import {
  wishlistAddValidator,
  wishlistMergeValidator,
  wishlistProductParamValidator,
} from "../validators/index.js";

const router = Router();

// A logged-in shopper's own wishlist. (Guests keep theirs in the browser.)
router.use(verifyJWT);

router.get("/", getWishlist);
router.post("/", wishlistLimiter, wishlistAddValidator(), validate, addItem);
router.post("/merge", wishlistLimiter, wishlistMergeValidator(), validate, mergeItems);
router.delete("/:productId", wishlistLimiter, wishlistProductParamValidator(), validate, removeItem);

export default router;
