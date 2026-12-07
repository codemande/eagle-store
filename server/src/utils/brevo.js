// Sends transactional emails through Brevo's free plan (about 300 emails a day).
// It calls Brevo's HTTP API with plain fetch, so it needs no extra package.
//
// Settings in server/.env:
//   BREVO_API_KEY    API key from Brevo > SMTP & API > API Keys (starts with xkeysib-)
//   MAIL_FROM_EMAIL  a sender address you verified in Brevo > Senders, Domains & Dedicated IPs
//   MAIL_FROM_NAME   the name shoppers see, e.g. "Eagle Store"
//
// Without BREVO_API_KEY the store still works: emails are skipped and a line
// is logged instead. Sending never throws, so an email problem can never
// block a payment or an admin action.

const clean = (value) => String(value ?? "").trim().replace(/^["']|["']$/g, "");

const DEFAULT_API_URL = "https://api.brevo.com/v3/smtp/email";
const TIMEOUT_MS = 10_000;

export const brevoApiKey = () => clean(process.env.BREVO_API_KEY);
const apiUrl = () => clean(process.env.BREVO_API_URL) || DEFAULT_API_URL;
const sender = () => ({
  email: clean(process.env.MAIL_FROM_EMAIL),
  name: clean(process.env.MAIL_FROM_NAME) || "Eagle Store",
});

const looksLikeEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || ""));

// Says what is wrong with the email settings, or null when they look usable.
export const emailSetupProblem = () => {
  const key = brevoApiKey();
  if (!key) return "no BREVO_API_KEY in server/.env";
  if (key.startsWith("xsmtpsib-")) {
    return (
      "BREVO_API_KEY is an SMTP key (starts with xsmtpsib-). This store needs an API key, " +
      "which starts with xkeysib-: Brevo > SMTP & API > \"API Keys\" tab > Generate a new API key"
    );
  }
  if (!key.startsWith("xkeysib-")) {
    return "BREVO_API_KEY does not look like a Brevo API key (it should start with xkeysib-)";
  }
  if (!sender().email) return "MAIL_FROM_EMAIL is empty in server/.env (use a sender you verified in Brevo)";
  if (!looksLikeEmail(sender().email)) return "MAIL_FROM_EMAIL is not a valid email address";
  return null;
};

export const isEmailEnabled = () => emailSetupProblem() === null;

// Logged once at startup so the developer can see whether emails go out.
export const describeEmailMode = () => {
  const problem = emailSetupProblem();
  if (problem) return `Emails: OFF. ${problem}. Order emails are skipped and logged instead.`;
  return `Emails: Brevo, sending as ${sender().name} <${sender().email}>.`;
};

// Sends one email. Resolves to { sent: true, messageId } or
// { sent: false, reason }. Never rejects.
// replyTo (optional, { email, name }) is where the reader's "Reply" goes, e.g.
// the shopper who wrote through the contact form.
export const sendEmail = async ({ to, subject, html, text, tags = [], replyTo }) => {
  const label = `"${subject}" to ${to?.email || "(no address)"}`;

  const problem = emailSetupProblem();
  if (problem) {
    console.log(` ✉️  Email NOT sent: ${label}. Reason: ${problem}.`);
    return { sent: false, reason: "disabled" };
  }
  if (!looksLikeEmail(to?.email)) {
    console.error(` ❌ Email not sent, bad recipient address: ${label}`);
    return { sent: false, reason: "bad-recipient" };
  }

  console.log(` ✉️  Sending ${label} through Brevo...`);
  try {
    const response = await fetch(apiUrl(), {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": brevoApiKey(),
      },
      body: JSON.stringify({
        sender: sender(),
        to: [{ email: to.email, ...(to.name ? { name: to.name } : {}) }],
        subject,
        htmlContent: html,
        textContent: text,
        ...(tags.length ? { tags } : {}),
        ...(looksLikeEmail(replyTo?.email)
          ? { replyTo: { email: replyTo.email, ...(replyTo.name ? { name: replyTo.name } : {}) } }
          : {}),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const msg = String(body?.message || "");
      let hint = "";
      if (response.status === 401) {
        hint = /ip/i.test(msg)
          ? "Brevo blocked this computer's/server's IP address: allow it (or turn IP blocking off) in Brevo > Security > Authorised IPs."
          : "Check BREVO_API_KEY in server/.env (an API key from the \"API Keys\" tab, starting with xkeysib-).";
      } else if (/sender/i.test(msg)) {
        hint = "MAIL_FROM_EMAIL must be a sender you verified in Brevo > Senders, Domains & Dedicated IPs > Senders.";
      } else if (/activat|suspend|not.*allowed|permission/i.test(msg) || response.status === 403) {
        hint = "Your Brevo account may not be activated for sending yet. Check your Brevo inbox/dashboard for an activation or review notice.";
      } else if (response.status === 429) {
        hint = "Brevo rate or daily limit reached (free plan: about 300 emails a day).";
      }
      console.error(
        ` ❌ Brevo refused ${label}: HTTP ${response.status} ${body?.code || ""} "${msg}". ${hint}`.trimEnd()
      );
      return { sent: false, reason: `http-${response.status}` };
    }

    console.log(
      ` ✅ Brevo accepted ${label} (${body?.messageId || "no id"}). ` +
      "Not in the inbox? Check spam, and Brevo > Transactional > Logs."
    );
    return { sent: true, messageId: body?.messageId };
  } catch (error) {
    console.error(` ❌ Could not reach Brevo for ${label}:`, error?.message || error);
    return { sent: false, reason: "network" };
  }
};
