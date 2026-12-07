import { Router } from "express";
import { getPaymentConfig } from "../controllers/order.controller.js";

const router = Router();

// The Stripe webhook is registered in app.js because it needs the raw body.
router.get("/config", getPaymentConfig);

export default router;
