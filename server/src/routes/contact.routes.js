import { Router } from "express";
import {
  sendContactMessage,
  listMessages,
  unreadCount,
  getMessage,
  replyToMessage,
  updateMessage,
  deleteMessage,
  myMessages,
  myUnreadCount,
  myMessage,
  replyToMine,
} from "../controllers/contact.controller.js";
import { contactLimiter, replyLimiter } from "../middlewares/security.middleware.js";
import { verifyJWT, verifyAdmin, optionalUser } from "../middlewares/auth.middleware.js";
import {
  contactMessageValidator,
  inboxListValidator,
  inboxIdValidator,
  inboxUpdateValidator,
  inboxReplyValidator,
} from "../validators/index.js";
import { validate } from "../middlewares/validator.middleware.js";

const router = Router();

// Public, with its own strict rate limit. A logged-in sender's message is
// linked to their account so it shows in their Inbox.
router.post("/", contactLimiter, optionalUser, contactMessageValidator(), validate, sendContactMessage);

// Shopper inbox: their own conversations only.
router.use("/my-messages", verifyJWT);
router.get("/my-messages", myMessages);
router.get("/my-messages/unread-count", myUnreadCount);
router.get("/my-messages/:id", inboxIdValidator(), validate, myMessage);
router.post("/my-messages/:id/replies", replyLimiter, inboxIdValidator(), inboxReplyValidator(), validate, replyToMine);

// Admin inbox. The demo admin may read; verifyJWT refuses its writes.
router.use("/messages", verifyJWT, verifyAdmin);
router.get("/messages", inboxListValidator(), validate, listMessages);
router.get("/messages/unread-count", unreadCount);
router.get("/messages/:id", inboxIdValidator(), validate, getMessage);
router.post("/messages/:id/replies", replyLimiter, inboxIdValidator(), inboxReplyValidator(), validate, replyToMessage);
router.patch("/messages/:id", inboxIdValidator(), inboxUpdateValidator(), validate, updateMessage);
router.delete("/messages/:id", inboxIdValidator(), validate, deleteMessage);

export default router;
