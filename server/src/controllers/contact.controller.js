import { createContactMessage } from "../models/message.models.js";
import { sendContactEmails } from "../utils/contact-emails.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";

const THANKS = "Thanks! Your message has been sent. We'll get back to you soon.";

// POST /api/v1/contact
// Saves the message, then sends the emails in the background.
const sendContactMessage = asyncHandler(async (req, res) => {
  const { name, email, phone, message, website } = req.body;

  // Honeypot: a filled "website" field means a bot. Reply normally, save nothing.
  if (website) {
    return res.status(201).json(new ApiResponse(201, {}, THANKS));
  }

  const saved = await createContactMessage({ name, email, phone, message });

  sendContactEmails(saved).catch(() => {});

  return res.status(201).json(new ApiResponse(201, { id: saved.id }, THANKS));
});

export { sendContactMessage };
