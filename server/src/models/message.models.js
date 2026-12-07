import { supabase, fromRow } from "../db/supabase.js";
import { ApiError } from "../utils/api-error.js";

// Messages sent through the contact form (table contact_messages, see
// supabase/contact-messages.sql). Only the server's secret key can read or
// write them: Row Level Security is on with no policies.
const TABLE = "contact_messages";

const fail = (error) => {
  if (error?.code === "PGRST205" || error?.code === "42P01") {
    console.error(
      " ❌ The contact_messages table is missing. Run supabase/contact-messages.sql " +
      "in the Supabase SQL Editor."
    );
    throw new ApiError(503, "The contact form is not available right now. Please email us instead.");
  }
  throw new ApiError(500, `Could not save your message: ${error.message}`);
};

export const createContactMessage = async ({ name, email, phone, message }) => {
  const { data, error } = await supabase
    .from(TABLE)
    .insert({
      name,
      email,
      phone: phone || null,
      message,
    })
    .select("id, name, email, phone, message, created_at")
    .single();
  if (error) fail(error);
  return fromRow(data);
};
