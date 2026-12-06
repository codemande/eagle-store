import { Router } from "express";
import { getPaymentConfig } from "../controllers/order.controller.js";

const router = Router();

// Public: tells the checkout page whether payments go to Stripe (test mode)
// or the demo payment step. The Stripe webhook is registered in app.js,
// because it needs the raw request body.
router.get("/config", getPaymentConfig);

export default router;
