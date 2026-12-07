import { createContactMessage } from "../models/message.models.js";
import { sendContactEmails } from "../utils/contact-emails.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";

const THANKS = "Thanks! Your message has been sent. We'll get back to you soon.";

// POST /api/v1/contact  { name, email, phone?, message, website? }
// Saves the message, then emails the store owner and sends the shopper a
// short "we got it" reply. Emails go out in the background: the message is
// already safe in the database, so the shopper never waits on Brevo.
const sendContactMessage = asyncHandler(async (req, res) => {
  const { name, email, phone, message, website } = req.body;

  // "website" is a hidden field people never see or fill in. Bots fill in
  // every field, so a value here means spam: answer as usual, save nothing.
  if (website) {
    return res.status(201).json(new ApiResponse(201, {}, THANKS));
  }

  const saved = await createContactMessage({ name, email, phone, message });

  sendContactEmails(saved).catch(() => {});

  return res.status(201).json(new ApiResponse(201, { id: saved.id }, THANKS));
});

export { sendContactMessage };
