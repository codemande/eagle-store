// Sign-up verification, password reset and password-changed emails. Without
// Brevo, verification and reset links are logged in development so the flows
// can still be tested.

import { sendEmail, isEmailEnabled } from "./brevo.js";
import { layout, escapeHtml, siteUrl, STORE_NAME, C } from "./order-emails.js";

const firstName = (user) => String(user?.fullname || "").trim().split(/\s+/)[0] || "there";
const ACCOUNT_FOOTER = () =>
  `You are getting this email because someone asked to reset the password of your ${STORE_NAME()} account.`;

// FORGOT_PASSWORD_REDIRECT_URL, else SITE_URL (or the first CLIENT_URL) + /reset-password.
export const resetPasswordUrl = (token) => {
  const custom = String(process.env.FORGOT_PASSWORD_REDIRECT_URL || "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\/+$/, "");
  const base = custom || `${siteUrl()}/reset-password`;
  return `${base}/${encodeURIComponent(token)}`;
};

// SITE_URL (or the first CLIENT_URL) + /verify-email/<token>: the client page
// confirms the address with one API call.
export const verifyEmailUrl = (token) => `${siteUrl()}/verify-email/${encodeURIComponent(token)}`;

export const emailVerificationEmail = (user, url, hours) => {
  const subject = `Verify your email for ${STORE_NAME()}`;
  const html = layout({
    preheader: `Confirm your email address to finish setting up your ${STORE_NAME()} account.`,
    heading: "Verify your email",
    intro:
      `Hi ${escapeHtml(firstName(user))}, welcome to ${escapeHtml(STORE_NAME())}! ` +
      "Please confirm this is your email address by clicking the button below.",
    body: `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.softer};border-left:4px solid ${C.green};border-radius:8px;">
        <tr><td style="padding:14px 18px;font-size:14px;line-height:1.6;color:${C.text};">
          The link expires in <strong>${hours} hours</strong>.
          If you didn't create an account, you can ignore this email.
        </td></tr>
      </table>`,
    buttonText: "Verify my email",
    buttonUrl: url,
    footerNote: `You are getting this email because an account was created at ${STORE_NAME()} with this address.`,
  });
  const text = [
    `Hi ${firstName(user)},`,
    "",
    `Welcome to ${STORE_NAME()}! Please confirm your email address here (expires in ${hours} hours):`,
    url,
    "",
    "If you didn't create an account, ignore this email.",
    "",
    STORE_NAME(),
  ].join("\n");
  return { subject, html, text };
};

export const passwordResetEmail = (user, url, minutes) => {
  const subject = `Reset your ${STORE_NAME()} password`;
  const html = layout({
    preheader: `Use this link within ${minutes} minutes to choose a new password.`,
    heading: "Reset your password",
    intro:
      `Hi ${escapeHtml(firstName(user))}, we got a request to reset the password for your ` +
      `${escapeHtml(STORE_NAME())} account. Click the button below to choose a new one.`,
    body: `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.softer};border-left:4px solid ${C.green};border-radius:8px;">
        <tr><td style="padding:14px 18px;font-size:14px;line-height:1.6;color:${C.text};">
          The link works <strong>once</strong> and expires in <strong>${minutes} minutes</strong>.
          If you didn't ask for this, you can ignore this email: your password stays the same.
        </td></tr>
      </table>`,
    buttonText: "Choose a new password",
    buttonUrl: url,
    footerNote: ACCOUNT_FOOTER(),
  });
  const text = [
    `Hi ${firstName(user)},`,
    "",
    `We got a request to reset the password for your ${STORE_NAME()} account.`,
    `Choose a new password here (works once, expires in ${minutes} minutes):`,
    url,
    "",
    "If you didn't ask for this, ignore this email: your password stays the same.",
    "",
    STORE_NAME(),
  ].join("\n");
  return { subject, html, text };
};

// keptSignedIn: changed on the profile page, so the device used stays signed in.
export const passwordChangedEmail = (user, { keptSignedIn = false } = {}) => {
  const signedOut = keptSignedIn
    ? "You're still signed in on the device you used, and every other device was logged out."
    : "Every device was logged out.";
  const subject = `Your ${STORE_NAME()} password was changed`;
  const loginUrl = `${siteUrl()}/login`;
  const forgotUrl = `${siteUrl()}/forgot-password`;
  const html = layout({
    preheader: "Your password was just changed.",
    heading: "Your password was changed",
    intro:
      `Hi ${escapeHtml(firstName(user))}, the password for your ${escapeHtml(STORE_NAME())} account ` +
      `was just changed. ${signedOut}`,
    body: `
      <p style="margin:0;font-size:14px;line-height:1.6;color:${C.text};">
        Wasn't you? <a href="${escapeHtml(forgotUrl)}" style="color:${C.green};font-weight:bold;">Reset your password again</a>
        straight away, then reply to this email so we can help.
      </p>`,
    buttonText: "Log in",
    buttonUrl: loginUrl,
    footerNote: `You are getting this email because the password of your ${STORE_NAME()} account changed.`,
  });
  const text = [
    `Hi ${firstName(user)},`,
    "",
    `The password for your ${STORE_NAME()} account was just changed. ${signedOut}`,
    `Log in: ${loginUrl}`,
    "",
    `Wasn't you? Reset it again straight away: ${forgotUrl}`,
    "",
    STORE_NAME(),
  ].join("\n");
  return { subject, html, text };
};

// Never throws.
export const sendVerificationEmail = async (user, token, hours) => {
  try {
    const url = verifyEmailUrl(token);
    if (!isEmailEnabled() && process.env.NODE_ENV !== "production") {
      console.log(` ✅ Email verification link for ${user.email} (dev only, email is off): ${url}`);
    }
    return await sendEmail({
      to: { email: user.email, name: user.fullname },
      ...emailVerificationEmail(user, url, hours),
      tags: ["email-verification"],
    });
  } catch (error) {
    console.error(" ❌ Verification email failed:", error?.message || error);
    return { sent: false, reason: "error" };
  }
};

// Never throws.
export const sendPasswordResetEmail = async (user, token, minutes) => {
  try {
    const url = resetPasswordUrl(token);
    if (!isEmailEnabled() && process.env.NODE_ENV !== "production") {
      console.log(` 🔑 Password reset link for ${user.email} (dev only, email is off): ${url}`);
    }
    return await sendEmail({
      to: { email: user.email, name: user.fullname },
      ...passwordResetEmail(user, url, minutes),
      tags: ["password-reset"],
    });
  } catch (error) {
    console.error(" ❌ Password reset email failed:", error?.message || error);
    return { sent: false, reason: "error" };
  }
};

// Never throws.
export const sendPasswordChangedEmail = async (user, options) => {
  try {
    return await sendEmail({
      to: { email: user.email, name: user.fullname },
      ...passwordChangedEmail(user, options),
      tags: ["password-changed"],
    });
  } catch (error) {
    console.error(" ❌ Password changed email failed:", error?.message || error);
    return { sent: false, reason: "error" };
  }
};
