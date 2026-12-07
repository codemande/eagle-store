import { Router } from "express";
import { changeCurrentPassword, checkResetToken, forgotPasswordRequest, refreshAccessToken, resetForgotPassword } from "../controllers/auth.controllers.js"
import { validate } from "../middlewares/validator.middleware.js";
import { userRegisterValidator, userLoginValidator, userForgotPasswordValidator, userResetForgotPasswordValidator, userChangeCurrentPasswordValidator, resetTokenParamValidator, userProfileValidator } from "../validators/index.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { getCurrentUser, login, logoutUser, registerUser, updateProfile } from "../controllers/user.controller.js";
import { resendEmailVerification, verifyEmail } from "../controllers/email.controller.js";
import { demoLogin, getDemoStatus } from "../controllers/demo.controller.js";
import {
  loginLimiter,
  registerLimiter,
  forgotPasswordLimiter,
  resetPasswordLimiter,
  emailLimiter,
  refreshLimiter,
  changePasswordLimiter,
  verifyEmailLimiter,
  demoLoginLimiter,
  profileLimiter,
} from "../middlewares/security.middleware.js";

const router = Router();

// Public
router.route("/register").post(registerLimiter, userRegisterValidator(), validate, registerUser);
router.route("/login").post(loginLimiter, userLoginValidator(), validate, login);
// Read-only demo admin (requires ENABLE_DEMO_ADMIN=true)
router.route("/demo-login").get(getDemoStatus).post(demoLoginLimiter, demoLogin);
router.route("/verify-email/:verificationToken").get(verifyEmailLimiter, verifyEmail);
router.route("/refresh-token").post(refreshLimiter, refreshAccessToken);
router.route("/forgot-password").post(forgotPasswordLimiter, userForgotPasswordValidator(), validate, forgotPasswordRequest);
router.route("/reset-password/:resetToken")
  .get(resetPasswordLimiter, resetTokenParamValidator(), validate, checkResetToken)
  .post(resetPasswordLimiter, userResetForgotPasswordValidator(), validate, resetForgotPassword);

// No verifyJWT: logout must work with an expired access token.
router.route("/logout").post(logoutUser);

// Authenticated (POST /current-user kept for backward compatibility)
router.route("/current-user").get(verifyJWT, getCurrentUser).post(verifyJWT, getCurrentUser);
router.route("/profile").patch(profileLimiter, verifyJWT, userProfileValidator(), validate, updateProfile);
router.route("/change-password").post(changePasswordLimiter, verifyJWT, userChangeCurrentPasswordValidator(), validate, changeCurrentPassword);
router.route("/resend-email-verification").post(emailLimiter, verifyJWT, resendEmailVerification);


export default router;