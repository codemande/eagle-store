import { supabase } from "./supabase.js";

// Checks that Supabase is reachable, the schema exists and the server's key
// can read it. Each failure gets a message that says what to fix.
const connectDB = async () => {
  const { error, status } = await supabase.from("products").select("id").limit(1);

  if (!error) {
    console.log(" ✅ Supabase connected");
    return;
  }

  let hint;
  if (error.code === "42501") {
    hint =
      "The tables exist but the server's key has no access to them. " +
      "Run supabase/schema.sql again in the SQL Editor: its GRANT statements fix this.";
  } else if (error.code === "PGRST205" || error.code === "42P01") {
    hint = "The tables do not exist yet. Run supabase/schema.sql in the Supabase SQL Editor.";
  } else if (status === 401 || /api key|jwt/i.test(error.message || "")) {
    hint =
      "Supabase rejected the key. Check SUPABASE_SECRET_KEY in server/.env " +
      "(the sb_secret_ key from Project Settings > API Keys, same project as SUPABASE_URL).";
  } else if (!status) {
    hint =
      "Could not reach Supabase. Check SUPABASE_URL and your internet connection, " +
      "and whether the project is paused (dashboard > Restore project).";
  } else {
    hint = "Is the project paused (dashboard > Restore project)?";
  }

  throw new Error(
    `Supabase check failed (HTTP ${status || "no response"}${error.code ? `, ${error.code}` : ""}` +
    `${error.message ? `: ${error.message}` : ""}). ${hint}`
  );
};

export default connectDB;
