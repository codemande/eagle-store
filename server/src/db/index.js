import { supabase } from "./supabase.js";

// Checks that Supabase is reachable and the schema has been created.
const connectDB = async () => {
  const { error } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true });

  if (error) {
    throw new Error(
      `Supabase check failed: ${error.message}. ` +
      "Is the project paused, or has supabase/schema.sql not been run yet?"
    );
  }
  console.log(" ✅ Supabase connected");
};

export default connectDB;
