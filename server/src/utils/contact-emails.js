// Contact form emails: a copy of each message for the store owner (Reply goes
// straight to the shopper), and a short "we got your message" reply to the
// shopper. Sent through Brevo (utils/brevo.js); skipped and logged when Brevo
// is not set up. The message is always saved in the database first, so
// nothing is lost when email is off.

import { sendEmail } from "./brevo.js";
import { layout, escapeHtml, siteUrl, STORE_NAME, C } from "./order-emails.js";

const clean = (value) => String(value ?? "").trim().replace(/^["']|["']$/g, "");

// Who gets the contact messages: CONTACT_TO_EMAIL, or the sender address.
export const contactInbox = () => clean(process.env.CONTACT_TO_EMAIL) || clean(process.env.MAIL_FROM_EMAIL);

const firstName = (name) => String(name || "").trim().split(/\s+/)[0] || "there";
// The auto-reply goes to whatever address was typed into the form, so it
// never repeats the message and only uses a short first name: that way the
// form can't be used to send someone else's text to a stranger's inbox.
const safeFirstName = (name) => {
  const first = firstName(name).replace(/[^\p{L}\p{M}'-]/gu, "").slice(0, 30);
  return first || "there";
};

// Keeps the shopper's line breaks, with everything escaped.
const paragraph = (value) => escapeHtml(value).replace(/\r?\n/g, "<br>");

const quoteBox = (message) => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.softer};border-left:4px solid ${C.green};border-radius:8px;">
    <tr><td style="padding:16px 18px;font-size:14px;line-height:1.6;color:${C.ink};">${paragraph(message)}</td></tr>
  </table>`;

const detailRow = (label, value) => `
  <tr>
    <td style="padding:6px 12px 6px 0;font-size:13px;color:${C.muted};white-space:nowrap;vertical-align:top;">${label}</td>
    <td style="padding:6px 0;font-size:14px;color:${C.ink};">${value}</td>
  </tr>`;

export const contactOwnerEmail = (msg) => {
  const subject = `New message from ${msg.name} (contact form)`;
  const mailto = `mailto:${encodeURIComponent(msg.email)}?subject=${encodeURIComponent(`Re: your message to ${STORE_NAME()}`)}`;
  const html = layout({
    preheader: String(msg.message).slice(0, 120),
    heading: "New contact form message",
    intro: `${escapeHtml(msg.name)} wrote to you through the website. Just press Reply to answer them.`,
    body: `
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">
        ${detailRow("Name", escapeHtml(msg.name))}
        ${detailRow("Email", `<a href="mailto:${escapeHtml(msg.email)}" style="color:${C.green};">${escapeHtml(msg.email)}</a>`)}
        ${msg.phone ? detailRow("Phone", escapeHtml(msg.phone)) : ""}
      </table>
      ${quoteBox(msg.message)}`,
    buttonText: `Reply to ${firstName(msg.name)}`,
    buttonUrl: mailto,
    footerNote: `Sent from the contact form at ${siteUrl()}/contact.`,
  });
  const text = [
    "New contact form message",
    "",
    `Name: ${msg.name}`,
    `Email: ${msg.email}`,
    ...(msg.phone ? [`Phone: ${msg.phone}`] : []),
    "",
    msg.message,
    "",
    "Reply to this email to answer them.",
  ].join("\n");
  return { subject, html, text };
};

export const contactAutoReplyEmail = (msg) => {
  const subject = `We got your message – ${STORE_NAME()}`;
  const html = layout({
    preheader: "Thanks for writing to us. We'll reply soon.",
    heading: "Thanks for getting in touch!",
    intro:
      `Hi ${escapeHtml(safeFirstName(msg.name))}, we got your message and will reply to this address ` +
      `within one or two working days.`,
    body: `
      <p style="margin:0;font-size:14px;line-height:1.6;color:${C.text};">
        Didn't write to us? Then someone typed your address by mistake, and you can ignore this email.
      </p>`,
    buttonText: "Browse the shop",
    buttonUrl: `${siteUrl()}/shop`,
    footerNote: `You are getting this email because you wrote to us through the ${STORE_NAME()} contact form.`,
  });
  const text = [
    `Hi ${safeFirstName(msg.name)},`,
    "",
    "Thanks for getting in touch! We got your message and will reply within one or two working days.",
    "",
    "Didn't write to us? Then someone typed your address by mistake, and you can ignore this email.",
    "",
    `${STORE_NAME()} - ${siteUrl()}/shop`,
  ].join("\n");
  return { subject, html, text };
};

// Sends both emails. Never throws. Resolves to { owner, autoReply } results.
export const sendContactEmails = async (msg) => {
  try {
    const inbox = contactInbox();
    const owner = inbox
      ? await sendEmail({
          to: { email: inbox, name: STORE_NAME() },
          replyTo: { email: msg.email, name: msg.name },
          ...contactOwnerEmail(msg),
          tags: ["contact-message"],
        })
      : (console.log(" ✉️  Contact message saved, but no CONTACT_TO_EMAIL or MAIL_FROM_EMAIL to send it to."),
        { sent: false, reason: "no-inbox" });

    const autoReply = await sendEmail({
      to: { email: msg.email, name: msg.name },
      ...contactAutoReplyEmail(msg),
      tags: ["contact-auto-reply"],
    });
    return { owner, autoReply };
  } catch (error) {
    console.error(" ❌ Contact emails failed:", error?.message || error);
    return { owner: { sent: false, reason: "error" }, autoReply: { sent: false, reason: "error" } };
  }
};
