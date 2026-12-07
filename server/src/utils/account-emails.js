// Account emails: the password reset link, and the notice sent after a
// password was changed. Same branded layout as the order emails, sent through
// Brevo (utils/brevo.js). Without Brevo set up they are skipped and logged,
// and in development the reset link is printed in the terminal so the flow
// can still be tested.

import { sendEmail, isEmailEnabled } from "./brevo.js";
import { layout, escapeHtml, siteUrl, STORE_NAME, C } from "./order-emails.js";

const firstName = (user) => String(user?.fullname || "").trim().split(/\s+/)[0] || "there";
const ACCOUNT_FOOTER = () =>
  `You are getting this email because someone asked to reset the password of your ${STORE_NAME()} account.`;

// Where the link in the email goes: the client's /reset-password/:token page.
// FORGOT_PASSWORD_REDIRECT_URL wins when set (older .env files have it),
// otherwise SITE_URL / the first CLIENT_URL.
export const resetPasswordUrl = (token) => {
  const custom = String(process.env.FORGOT_PASSWORD_REDIRECT_URL || "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\/+$/, "");
  const base = custom || `${siteUrl()}/reset-password`;
  return `${base}/${encodeURIComponent(token)}`;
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

export const passwordChangedEmail = (user) => {
  const subject = `Your ${STORE_NAME()} password was changed`;
  const loginUrl = `${siteUrl()}/login`;
  const forgotUrl = `${siteUrl()}/forgot-password`;
  const html = layout({
    preheader: "Your password was just changed.",
    heading: "Your password was changed",
    intro:
      `Hi ${escapeHtml(firstName(user))}, the password for your ${escapeHtml(STORE_NAME())} account ` +
      `was just changed, and every device was logged out.`,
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
    `The password for your ${STORE_NAME()} account was just changed, and every device was logged out.`,
    `Log in: ${loginUrl}`,
    "",
    `Wasn't you? Reset it again straight away: ${forgotUrl}`,
    "",
    STORE_NAME(),
  ].join("\n");
  return { subject, html, text };
};

// Never throws.
export const sendPasswordResetEmail = async (user, token, minutes) => {
  try {
    const url = resetPasswordUrl(token);
    if (!isEmailEnabled() && process.env.NODE_ENV !== "production") {
      // Lets you test the reset flow on your computer before Brevo is set up.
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
export const sendPasswordChangedEmail = async (user) => {
  try {
    return await sendEmail({
      to: { email: user.email, name: user.fullname },
      ...passwordChangedEmail(user),
      tags: ["password-changed"],
    });
  } catch (error) {
    console.error(" ❌ Password changed email failed:", error?.message || error);
    return { sent: false, reason: "error" };
  }
};
