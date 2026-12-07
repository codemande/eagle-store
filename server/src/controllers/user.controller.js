import {
  findUserById,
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
import { cookieOptions, loginCookieOptions } from "../utils/cookie-options.js";
import jwt from "jsonwebtoken";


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

  // Same answer for "no such email" and "wrong password", so the login form
  // can't be used to find out which emails have accounts.
  // The shared demo admin only signs in through /auth/demo-login.
  const isPasswordValid = user && user.role !== "demo_admin"
    ? await isPasswordCorrect(user, password)
    : false;

  if(!user || !isPasswordValid){
    throw new ApiError(401, "Invalid email or password");
  }

  const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user.id);

  // The tokens travel only in httpOnly cookies, which page scripts cannot
  // read. They are deliberately left out of the JSON body.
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

// Logout User
// Needs no valid access token: it always clears the cookies, and if the
// refresh token is genuine it is also wiped from the database so it can never
// be used again.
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
      // Expired or fake token: nothing stored to wipe. Still clear cookies.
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
