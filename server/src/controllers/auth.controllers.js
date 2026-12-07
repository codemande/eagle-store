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
  // Cookie only: the refresh token is never readable by page scripts.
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

// Creates a reset link and emails it (through Brevo). The work happens after
// the reply is sent, so the answer is the same, and takes the same time,
// whether or not the email has an account: the form can't be used to find
// out who is registered.
const createAndSendResetLink = async (email) => {
  try {
    const user = await findUserByEmail(email);
    // No reset emails for the shared read-only demo admin.
    if (!user || user.role === "demo_admin") return;

    // A new request replaces any older link: only the latest one works.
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

  // Never rejects: errors are logged inside.
  createAndSendResetLink(email);
})

// GET: lets the reset page say straight away when a link is old or used,
// before the shopper types a new password. Reveals nothing else.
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

  // One update that checks the token, sets the password, clears the token
  // (single use) and logs out every device (a reset usually means the old
  // password may have leaked).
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

const changeCurrentPassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;

  const user = await findUserById(req.user?._id);

  if(!user){
    throw new ApiError(404, "User does not exist");
  }

  const isPasswordValid = await isPasswordCorrect(user, oldPassword);

  if(!isPasswordValid){
    throw new ApiError(400, "Invalid old password")
  };

  await updateUser(user.id, { password: newPassword });

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        {},
        "Password changed successfully"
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
