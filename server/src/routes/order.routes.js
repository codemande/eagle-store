import { Router } from "express";
import {
  createOrder,
  payForOrder,
  confirmPayment,
  demoPay,
  cancelMyOrder,
  getMyOrders,
  getOrder,
  getAllOrders,
  updateOrderStatus,
} from "../controllers/order.controller.js";
import { verifyJWT, verifyAdmin } from "../middlewares/auth.middleware.js";
import { orderLimiter } from "../middlewares/security.middleware.js";
import { validate } from "../middlewares/validator.middleware.js";
import { orderCreateValidator, orderIdValidator, orderStatusValidator } from "../validators/index.js";
import { ORDER_STATUSES } from "../models/order.models.js";

const router = Router();

// All order routes require authentication.
router.use(verifyJWT);

// Shopper
router.route("/")
  .get(getMyOrders)
  .post(orderLimiter, orderCreateValidator(), validate, createOrder);

// Admin (must be registered before "/:id")
router.get("/admin/all", verifyAdmin, getAllOrders);
router.patch("/:id/status", verifyAdmin, orderIdValidator(), orderStatusValidator(ORDER_STATUSES), validate, updateOrderStatus);

router.get("/:id", orderIdValidator(), validate, getOrder);
router.post("/:id/pay", orderLimiter, orderIdValidator(), validate, payForOrder);
router.post("/:id/confirm-payment", orderIdValidator(), validate, confirmPayment);
router.post("/:id/demo-pay", orderLimiter, orderIdValidator(), validate, demoPay);
router.post("/:id/cancel", orderLimiter, orderIdValidator(), validate, cancelMyOrder);

export default router;
