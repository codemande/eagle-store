import {
  findUserById,
  findUserByEmail,
  updateUser,
  findUserByValidToken,
  resetPasswordWithToken,
  isPasswordCorrect,
  generateAccessToken,
  generateRefreshToken,
  generateTemporaryToken,
  hashToken,
  TEMPORARY_TOKEN_MINUTES,
} from "../models/user.models.js";
import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import { sendPasswordResetEmail, sendPasswordChangedEmail } from "../utils/account-emails.js";
import jwt from "jsonwebtoken"
import { loginCookieOptions } from "../utils/cookie-options.js";

const generateAccessAndRefreshTokens = async (userId) => {
  try {
    const user = await findUserById(userId);
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    await updateUser(user.id, { refreshToken });
    return { accessToken, refreshToken }
  } catch (error) {
    throw new ApiError(
      500,
      "Something went wrong while generating access token",
    )
  }
};

const refreshAccessToken = asyncHandler(async (req, res) => {
  // httpOnly cookie only.
  const incomingRefreshToken = req.cookies?.refreshToken;

  if(!incomingRefreshToken){
    throw new ApiError(401, "Unauthorized access");
  }

  try {
    const decodetoken = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET);

    const user = await findUserById(decodetoken?._id);

    if(!user){
      throw new ApiError(401, "Invalid refresh token");
    }

    if(incomingRefreshToken !== user?.refreshToken){
      throw new ApiError(401, "Refresh token in expired");
    }

    // generateAccessAndRefreshTokens also stores the new refresh token.
    const { accessToken, refreshToken: newRefreshToken } = await generateAccessAndRefreshTokens(user.id);

    return res
      .status(200)
      .cookie("accessToken", accessToken, loginCookieOptions)
      .cookie("refreshToken", newRefreshToken, loginCookieOptions)
      .json(
        new ApiResponse(200, {}, "Access token refreshed")
      )
  } catch (error) {
    throw new ApiError(401, "invalid refresh token");
  }
})

// Responds before doing any work so the response and its timing are the same
// whether or not the account exists (prevents account enumeration).
const createAndSendResetLink = async (email) => {
  try {
    const user = await findUserByEmail(email);
    // The demo admin never receives reset emails.
    if (!user || user.role === "demo_admin") return;

    // A new request invalidates any earlier link.
    const { unHashedToken, hashedToken, tokenExpiry } = generateTemporaryToken();
    await updateUser(user.id, {
      forgotPasswordToken: hashedToken,
      forgotPasswordExpiry: tokenExpiry,
    });

    await sendPasswordResetEmail(user, unHashedToken, TEMPORARY_TOKEN_MINUTES);
  } catch (error) {
    console.error(" ❌ Could not create a password reset link:", error?.message || error);
  }
};

const forgotPasswordRequest = asyncHandler(async (req, res) => {
  const { email } = req.body;

  res
    .status(200)
    .json(
      new ApiResponse(
        200,
        {},
        "If that email has an account, we've sent a link to reset the password. Check your inbox (and spam folder)."
      )
    );

  
  createAndSendResetLink(email);
})

// Lets the reset page reject a stale link before the user types a password.
const checkResetToken = asyncHandler(async (req, res) => {
  const user = await findUserByValidToken("forgotPassword", hashToken(req.params.resetToken));
  if (!user) {
    throw new ApiError(400, "This reset link is invalid or has expired. Please ask for a new one.");
  }
  return res.status(200).json(new ApiResponse(200, { valid: true }, "Reset link is valid"));
})

const resetForgotPassword = asyncHandler(async (req, res) => {
  const { resetToken } = req.params;
  const { newPassword } = req.body;

  // Atomically verifies and clears the token, sets the password and revokes
  // all sessions.
  const user = await resetPasswordWithToken(hashToken(resetToken), newPassword);

  if(!user){
    throw new ApiError(400, "This reset link is invalid or has expired. Please ask for a new one.")
  }

  sendPasswordChangedEmail(user).catch(() => {});

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        {},
        "Your password has been reset. You can now log in with your new password."
      )
    )
})

// Profile page. Keeps this device signed in with fresh tokens; the new refresh
// token and the password version in access tokens sign every other device out.
const changeCurrentPassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;

  const user = await findUserById(req.user?._id);

  if(!user){
    throw new ApiError(404, "User does not exist");
  }

  const isPasswordValid = await isPasswordCorrect(user, oldPassword);

  if(!isPasswordValid){
    const message = "Your current password is not correct";
    throw new ApiError(400, message, [{ oldPassword: message }]);
  };

  await updateUser(user.id, { password: newPassword });
  const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user.id);

  sendPasswordChangedEmail(user, { keptSignedIn: true }).catch(() => {});

  return res
    .status(200)
    .cookie("accessToken", accessToken, loginCookieOptions)
    .cookie("refreshToken", refreshToken, loginCookieOptions)
    .json(
      new ApiResponse(
        200,
        {},
        "Password changed. You're still signed in here; other devices will need to log in again."
      ),
    )
});

export {
  generateAccessAndRefreshTokens,
  refreshAccessToken,
  forgotPasswordRequest,
  resetForgotPassword,
  checkResetToken,
  changeCurrentPassword,
};
