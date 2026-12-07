import { Router } from "express";
import { sendContactMessage } from "../controllers/contact.controller.js";
import { contactLimiter } from "../middlewares/security.middleware.js";
import { contactMessageValidator } from "../validators/index.js";
import { validate } from "../middlewares/validator.middleware.js";

const router = Router();

// Open to everyone (no login needed), so it has its own tight rate limit.
router.post("/", contactLimiter, contactMessageValidator(), validate, sendContactMessage);

export default router;
