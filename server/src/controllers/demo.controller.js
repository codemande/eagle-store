import jwt from "jsonwebtoken";
import { findUserByEmail, toPublicUser } from "../models/user.models.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";
import { cookieOptions } from "../utils/cookie-options.js";
import { demoAdminEmail, demoSessionHours, isDemoEnabled, isDemoUser } from "../utils/demo.js";

// GET /api/v1/auth/demo-login  (public)
// Tells the login page whether to show the "Try the admin demo" button.
export const getDemoStatus = (req, res) => {
  return res
    .status(200)
    .json(new ApiResponse(200, { enabled: isDemoEnabled() }, "Admin demo status"));
};

// POST /api/v1/auth/demo-login  (public, rate limited)
// Logs the visitor in as the shared read-only demo admin. No password is
// involved: the account has none that works. The session is a single
// access-token cookie (no refresh token), so nothing is written to the
// database and many visitors can use the demo at the same time.
export const demoLogin = asyncHandler(async (req, res) => {
  if (!isDemoEnabled()) {
    throw new ApiError(404, "The admin demo is not available on this site");
  }

  const user = await findUserByEmail(demoAdminEmail());
  // Only an account whose role is exactly "demo_admin" can be used. A real
  // admin (or shopper) account behind DEMO_ADMIN_EMAIL is refused.
  if (!user || !isDemoUser(user)) {
    console.error(
      " ❌ Admin demo: no account with role 'demo_admin' for DEMO_ADMIN_EMAIL. " +
      "Run supabase/demo-admin.sql in the Supabase SQL Editor."
    );
    throw new ApiError(503, "The admin demo isn't set up yet. Please try again later.");
  }

  const hours = demoSessionHours();
  const accessToken = jwt.sign(
    { _id: user.id, email: user.email, demo: true },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: `${hours}h` }
  );

  return res
    .status(200)
    // Replaces any earlier login in this browser.
    .clearCookie("refreshToken", cookieOptions)
    .cookie("accessToken", accessToken, { ...cookieOptions, maxAge: hours * 60 * 60 * 1000 })
    .json(
      new ApiResponse(
        200,
        { user: toPublicUser(user), demo: true, expiresInHours: hours },
        "Welcome to the admin demo. It's read-only, so look around freely."
      )
    );
});
