import { createClient } from "@supabase/supabase-js";

// Server-only client. It uses the secret (service_role) key, which bypasses
// Row Level Security, so this file must never be imported by the client app.

const HELP =
  "Set SUPABASE_URL in server/.env to the Project URL, which looks like " +
  "https://<project-ref>.supabase.co (Supabase dashboard > Project Settings > Data API). " +
  "See server/.env.example.";

// Turns what people commonly paste into the Project URL. Never logs the raw
// value, because a database connection string contains the DB password.
export const resolveSupabaseUrl = (raw) => {
  const value = String(raw ?? "").trim().replace(/^["']|["']$/g, "").trim();

  if (!value) {
    throw new Error(`SUPABASE_URL is missing. ${HELP}`);
  }
  if (/^(sb_|eyJ)/.test(value)) {
    throw new Error(`SUPABASE_URL looks like an API key, not a URL. ${HELP}`);
  }

  // Postgres connection string, e.g.
  //   postgresql://postgres:PASSWORD@db.<ref>.supabase.co:5432/postgres
  //   postgresql://postgres.<ref>:PASSWORD@aws-0-<region>.pooler.supabase.com:6543/postgres
  if (/^postgres(ql)?:\/\//i.test(value)) {
    let ref;
    try {
      const parsed = new URL(value);
      ref =
        parsed.hostname.match(/^db\.([a-z0-9]+)\.supabase\.co$/i)?.[1] ||
        decodeURIComponent(parsed.username).match(/^postgres\.([a-z0-9]+)$/i)?.[1];
    } catch {
      // fall through to the error below
    }
    if (!ref) {
      throw new Error(
        `SUPABASE_URL holds a database connection string, not the Project URL. ${HELP}`
      );
    }
    const url = `https://${ref.toLowerCase()}.supabase.co`;
    console.warn(
      ` ⚠️  SUPABASE_URL holds the database connection string (which includes your DB password). ` +
      `Using ${url} instead. Please set SUPABASE_URL to that URL, and move the connection ` +
      `string to DATABASE_URL if you want to use npm run db:setup.`
    );
    return url;
  }

  // Dashboard link, e.g. https://supabase.com/dashboard/project/<ref>/...
  const dashboardRef = value.match(/supabase\.com\/dashboard\/project\/([a-z0-9]+)/i)?.[1];
  if (dashboardRef) {
    return `https://${dashboardRef.toLowerCase()}.supabase.co`;
  }

  // Bare project ref, or a host without https://
  if (/^[a-z0-9]{20}$/i.test(value)) return `https://${value.toLowerCase()}.supabase.co`;
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;

  let parsed;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error(`SUPABASE_URL is not a valid URL. ${HELP}`);
  }
  if (!parsed.hostname.includes(".")) {
    throw new Error(`SUPABASE_URL is not a valid URL. ${HELP}`);
  }
  // Drop any path such as /rest/v1/ that was copied along with the URL.
  return parsed.origin;
};

const url = resolveSupabaseUrl(process.env.SUPABASE_URL);
const secretKey = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "")
  .trim()
  .replace(/^["']|["']$/g, "");

if (!secretKey) {
  throw new Error(
    "SUPABASE_SECRET_KEY is missing. Copy the secret key (starts with sb_secret_) from " +
    "Supabase dashboard > Project Settings > API Keys into server/.env."
  );
}
if (secretKey.startsWith("sb_publishable_")) {
  throw new Error(
    "SUPABASE_SECRET_KEY holds the publishable key. The server needs the secret key " +
    "(starts with sb_secret_) from Project Settings > API Keys."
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
