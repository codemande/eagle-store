import {
  findUserById,
  findUserByValidToken,
  updateUser,
  generateTemporaryToken,
  hashToken,
  EMAIL_VERIFICATION_HOURS,
} from "../models/user.models.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";
import { sendVerificationEmail } from "../utils/account-emails.js";


const verifyEmail = asyncHandler(async (req, res) => {
  const { verificationToken } = req.params;

  if(!verificationToken) {
    throw new ApiError(400, "Email verification token is missing");
  };

  const user = await findUserByValidToken("emailVerification", hashToken(verificationToken));

  if(!user){
    throw new ApiError(400, "Token is invalid or expired");
  }

  await updateUser(user.id, {
    emailVerificationToken: undefined,
    emailVerificationExpiry: undefined,
    isEmailVerified: true,
  });

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        {
          isEmailVerified: true,
        },
        "Email is verified",
      )
    )
});

const resendEmailVerification = asyncHandler(async (req, res) => {
  const user = await findUserById(req.user?._id);

  if(!user){
    throw new ApiError(404, "user does not exist")
  }

  if(user.isEmailVerified){
    throw new ApiError(409, "Email is already verified")
  }

  // A new link replaces the previous one.
  const { unHashedToken, hashedToken, tokenExpiry } = generateTemporaryToken(EMAIL_VERIFICATION_HOURS * 60);

  await updateUser(user.id, {
    emailVerificationToken: hashedToken,
    emailVerificationExpiry: tokenExpiry,
  });

  res
    .status(200)
    .json(
      new ApiResponse(
        200,
        {},
        "We've sent a new verification link to your email.",
      )
    );

  sendVerificationEmail(user, unHashedToken, EMAIL_VERIFICATION_HOURS).catch(() => {});
});


export {
  verifyEmail,
  resendEmailVerification,
}
