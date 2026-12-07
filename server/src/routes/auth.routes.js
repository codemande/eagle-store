import { Router } from "express";
import { changeCurrentPassword, checkResetToken, forgotPasswordRequest, refreshAccessToken, resetForgotPassword } from "../controllers/auth.controllers.js"
import { validate } from "../middlewares/validator.middleware.js";
import { userRegisterValidator, userLoginValidator, userForgotPasswordValidator, userResetForgotPasswordValidator, userChangeCurrentPasswordValidator, resetTokenParamValidator } from "../validators/index.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { getCurrentUser, login, logoutUser, registerUser } from "../controllers/user.controller.js";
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
} from "../middlewares/security.middleware.js";

const router = Router();

//unsecured routes
router.route("/register").post(registerLimiter, userRegisterValidator(), validate, registerUser);
router.route("/login").post(loginLimiter, userLoginValidator(), validate, login);
// "Try the admin demo" (read-only shared admin; off unless ENABLE_DEMO_ADMIN=true).
router.route("/demo-login").get(getDemoStatus).post(demoLoginLimiter, demoLogin);
router.route("/verify-email/:verificationToken").get(verifyEmailLimiter, verifyEmail);
router.route("/refresh-token").post(refreshLimiter, refreshAccessToken);
router.route("/forgot-password").post(forgotPasswordLimiter, userForgotPasswordValidator(), validate, forgotPasswordRequest);
router.route("/reset-password/:resetToken")
  .get(resetPasswordLimiter, resetTokenParamValidator(), validate, checkResetToken)
  .post(resetPasswordLimiter, userResetForgotPasswordValidator(), validate, resetForgotPassword);

// Logout works even when the short-lived access token has already expired:
// it always clears the login cookies, and forgets the refresh token if one
// was sent. (With verifyJWT here, an expired token meant the cookies stayed
// and the user was logged straight back in on the next page load.)
router.route("/logout").post(logoutUser);

//secured routes
// GET is what the client uses to restore the session on page load.
// POST is kept so older callers still work.
router.route("/current-user").get(verifyJWT, getCurrentUser).post(verifyJWT, getCurrentUser);
router.route("/change-password").post(changePasswordLimiter, verifyJWT, userChangeCurrentPasswordValidator(), validate, changeCurrentPassword);
router.route("/resend-email-verification").post(emailLimiter, verifyJWT, resendEmailVerification);


export default router;