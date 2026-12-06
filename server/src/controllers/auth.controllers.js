import {
  findUserById,
  findUserByEmail,
  findUserByValidToken,
  updateUser,
  isPasswordCorrect,
  generateAccessToken,
  generateRefreshToken,
  generateTemporaryToken,
  hashToken,
} from "../models/user.models.js";
import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import { forgotPasswordMailgenContent, sendEmail } from "../utils/mail.js";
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

const forgotPasswordRequest = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const user = await findUserByEmail(email);

  // Same reply whether or not the email has an account, so this form can't be
  // used to find out who is registered.
  const reply = () => res
    .status(200)
    .json(
      new ApiResponse(
        200,
        {},
        "If that email has an account, a password reset link has been sent to it"
      )
    );

  if(!user){
    return reply();
  }

  const { unHashedToken, hashedToken, tokenExpiry } = generateTemporaryToken();

  await updateUser(user.id, {
    forgotPasswordToken: hashedToken,
    forgotPasswordExpiry: tokenExpiry,
  });

  await sendEmail({
    email: user?.email,
    subject: "Password reset request",
    mailgenContent: forgotPasswordMailgenContent(
      user.fullname,
      `${process.env.FORGOT_PASSWORD_REDIRECT_URL}/${unHashedToken}`,
    ),
  });

  return reply();
})

const resetForgotPassword = asyncHandler(async (req, res) => {
  const { resetToken } = req.params;
  const { newPassword } = req.body;

  const user = await findUserByValidToken("forgotPassword", hashToken(resetToken));

  if(!user){
    throw new ApiError(400, "Token is invalid or expired")
  }

  // Also log out every device: a reset usually means the old password leaked.
  await updateUser(user.id, {
    forgotPasswordToken: undefined,
    forgotPasswordExpiry: undefined,
    password: newPassword,
    refreshToken: null,
  });

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        {},
        "Password reset successfully"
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
  changeCurrentPassword,
};
