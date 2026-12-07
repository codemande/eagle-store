import {
  findUserById,
  findUserByEmail,
  createUser,
  updateUser,
  isPasswordCorrect,
  generateTemporaryToken,
  toPublicUser,
  EMAIL_VERIFICATION_HOURS,
} from "../models/user.models.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";
import { sendVerificationEmail } from "../utils/account-emails.js";
import { generateAccessAndRefreshTokens } from "./auth.controllers.js";
import { cookieOptions, loginCookieOptions } from "../utils/cookie-options.js";
import jwt from "jsonwebtoken";


const registerUser = asyncHandler(async(req, res) => {
  const { email, fullname, phone, password } = req.body;

  const existedUser = await findUserByEmail(email);

  if(existedUser){
    throw new ApiError(409, "User already exists", [])
  }

  const { unHashedToken, hashedToken, tokenExpiry } = generateTemporaryToken(EMAIL_VERIFICATION_HOURS * 60);

  // createUser also returns 409 for a duplicate phone number.
  const user = await createUser({
    email,
    fullname,
    phone,
    password,
    isEmailVerified: false,
    emailVerificationToken: hashedToken,
    emailVerificationExpiry: tokenExpiry,
  });

  res
    .status(201)
    .json(
      new ApiResponse(
        201,
        { user: toPublicUser(user) },
        "Account created. We've sent you an email with a link to verify your address."
      )
    );

  // After the reply, so a slow or failing email never blocks or fails sign-up.
  sendVerificationEmail(user, unHashedToken, EMAIL_VERIFICATION_HOURS).catch(() => {});
});

const login = asyncHandler(async(req, res) => {
  const { email, password } = req.body;

  if ((!email ) || !password) {
    throw new ApiError(400, "Email and password are required");
  }

  const user = await findUserByEmail(email);

  // Identical response for unknown email and wrong password (no enumeration).
  // The demo admin can only sign in through /auth/demo-login.
  const isPasswordValid = user && user.role !== "demo_admin"
    ? await isPasswordCorrect(user, password)
    : false;

  if(!user || !isPasswordValid){
    throw new ApiError(401, "Invalid email or password");
  }

  const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user.id);

  // Tokens are sent only as httpOnly cookies, never in the body.
  return res
    .status(200)
    .cookie("accessToken", accessToken, loginCookieOptions)
    .cookie("refreshToken", refreshToken, loginCookieOptions)
    .json(
      new ApiResponse(
        200,
        { user: toPublicUser(user) },
        "User logged in successfully"
      )
    )
});

// Works without a valid access token: always clears cookies and revokes the
// refresh token when it is valid.
const logoutUser = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies?.refreshToken;
  if (refreshToken) {
    try {
      const decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
      const user = await findUserById(decoded?._id);
      if (user && user.refreshToken === refreshToken) {
        await updateUser(user.id, { refreshToken: null });
      }
    } catch {
      // Invalid or expired token: just clear cookies.
    }
  }

  return res
    .status(200)
    .clearCookie("accessToken", cookieOptions)
    .clearCookie("refreshToken", cookieOptions)
    .json(
      new ApiResponse(
        200,
        {},
        "User logged out"
      )
    );
});

const getCurrentUser = asyncHandler(async (req, res) => {
  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        req.user,
        "Current user fetched successfully"
      )
    )
})

let warnedMissingAddress = false;

// PATCH /api/v1/auth/profile  { fullname, phone, address }
// Email is read-only. The demo admin is refused in verifyJWT (read-only).
const updateProfile = asyncHandler(async (req, res) => {
  const { fullname, phone, address } = req.body;
  const fields = { fullname, phone };
  if (address !== undefined) fields.address = address === "" ? null : address;

  let user;
  let addressSaved = address !== undefined;
  try {
    user = await updateUser(req.user._id, fields);
  } catch (error) {
    // Database without supabase/profile-and-tracking.sql: save the rest.
    if (error?.code !== "MISSING_COLUMN" || !("address" in fields)) throw error;
    if (!warnedMissingAddress) {
      warnedMissingAddress = true;
      console.warn(
        " ⚠️  users.shipping_address is missing, so saved addresses are off. " +
        "Run supabase/profile-and-tracking.sql in the Supabase SQL Editor."
      );
    }
    delete fields.address;
    addressSaved = false;
    user = await updateUser(req.user._id, fields);
  }
  if (!user) throw new ApiError(404, "User does not exist");

  const message = address !== undefined && !addressSaved
    ? "Name and phone saved. Your address couldn't be saved yet because the store's database needs a quick update."
    : "Your profile has been updated";

  return res
    .status(200)
    .json(new ApiResponse(200, { user: toPublicUser(user), addressSaved }, message));
});

export {
  registerUser,
  login,
  logoutUser,
  getCurrentUser,
  updateProfile,
}
