import { createClient } from "@supabase/supabase-js";

// Server-only client. It uses the secret (service_role) key, which bypasses
// Row Level Security, so this file must never be imported by the client app.
const url = process.env.SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !secretKey) {
  throw new Error(
    "SUPABASE_URL and SUPABASE_SECRET_KEY must be set in server/.env (see server/.env.example)"
  );
}

export const supabase = createClient(url, secretKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

// Turns snake_case row keys into the camelCase shape the API has always
// returned, and adds `_id` (the client and JWT payloads use it).
const toCamel = (key) => key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());

export const fromRow = (row) => {
  if (!row) return null;
  const out = { _id: row.id };
  for (const [key, value] of Object.entries(row)) {
    out[toCamel(key)] = value;
  }
  return out;
};

// Postgres error for a malformed uuid, e.g. GET /products/:id with "abc".
export const isInvalidId = (error) => error?.code === "22P02";
