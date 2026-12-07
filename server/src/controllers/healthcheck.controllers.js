import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";
import { supabase } from "../db/supabase.js";

// GET /api/v1/healthcheck        -> is the server up? (Render's health check)
// GET /api/v1/healthcheck?db=1   -> also runs one tiny database read. Point an
//   uptime pinger (UptimeRobot) here: it keeps the free Render server awake
//   AND gives the free Supabase project regular activity so it doesn't pause.
const healthCheck = asyncHandler(async (req, res) => {
  if (req.query.db !== "1") {
    return res.status(200).json(new ApiResponse(200, { message: "Server is running" }));
  }

  const { error } = await supabase.from("products").select("id").limit(1);
  if (error) {
    console.error(" ❌ Health check: database read failed:", error.message);
    return res.status(503).json({ success: false, message: "Database unavailable", errors: [] });
  }
  return res.status(200).json(new ApiResponse(200, { message: "Server is running", database: "ok" }));
});

export { healthCheck };
