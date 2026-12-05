import {
  findUserByEmail,
  createUser,
  updateUser,
  isPasswordCorrect,
  generateTemporaryToken,
  toPublicUser,
} from "../models/user.models.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";
import { emailVerificationMailgenContent, sendEmail } from "../utils/mail.js";
import { generateAccessAndRefreshTokens } from "./auth.controllers.js";


// Register User
const registerUser = asyncHandler(async(req, res) => {
  const { email, fullname, phone, password } = req.body;

  const existedUser = await findUserByEmail(email);

  if(existedUser){
    throw new ApiError(409, "User already exists", [])
  }

  const { unHashedToken, hashedToken, tokenExpiry } = generateTemporaryToken();

  // A duplicate phone number also comes back as 409 from createUser.
  const user = await createUser({
    email,
    fullname,
    phone,
    password,
    isEmailVerified: false,
    emailVerificationToken: hashedToken,
    emailVerificationExpiry: tokenExpiry,
  });

  await sendEmail(
    {
      email: user?.email,
      subject: "Please verify your email",
      mailgenContent: emailVerificationMailgenContent(
        user.fullname,
        `${req.protocol}://${req.get("host")}/api/v1/auth/verify-email/${unHashedToken}`
      )
    }
  );

  return res
    .status(201)
    .json(
      new ApiResponse(
        200,
        { user: toPublicUser(user) },
        "User registered successfully and verification email has been sent on your email"
      )
    )
});

// Login User
const login = asyncHandler(async(req, res) => {
  const { email, password } = req.body;

  if ((!email ) || !password) {
    throw new ApiError(400, "Email and password are required");
  }

  const user = await findUserByEmail(email);

  if(!user){
    throw new ApiError(400, "User does not exist")
  }

  const isPasswordValid = await isPasswordCorrect(user, password);

  if(!isPasswordValid){
    throw new ApiError(400, "Invalid Credentials");
  }

  const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user.id);

  const options = {
    httpOnly: true,
    secure: true
  }

  return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(
      new ApiResponse(
        200,
        {
          user: toPublicUser(user),
          accessToken,
          refreshToken
        },
        "User logged in successfully"
      )
    )
});

// Logout User
const logoutUser = asyncHandler(async (req, res) => {
  await updateUser(req.user._id, { refreshToken: null });

  const options = {
    httpOnly: true,
    secure: true
  }
  return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(
      new ApiResponse(
        200,
        {},
        "User logged out"
      )
    );
});

// Current User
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


export {
  registerUser,
  login,
  logoutUser,
  getCurrentUser,
}
