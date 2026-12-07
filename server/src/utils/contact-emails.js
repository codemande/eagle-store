// Owner notification (Reply-To: the sender) and an auto-reply to the sender.

import { sendEmail } from "./brevo.js";
import { layout, escapeHtml, siteUrl, STORE_NAME, C } from "./order-emails.js";

const clean = (value) => String(value ?? "").trim().replace(/^["']|["']$/g, "");


export const contactInbox = () => clean(process.env.CONTACT_TO_EMAIL) || clean(process.env.MAIL_FROM_EMAIL);

const firstName = (name) => String(name || "").trim().split(/\s+/)[0] || "there";
// The auto-reply goes to an unverified address, so it never echoes the message
// (prevents using the form to send arbitrary text to third parties).
const safeFirstName = (name) => {
  const first = firstName(name).replace(/[^\p{L}\p{M}'-]/gu, "").slice(0, 30);
  return first || "there";
};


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

// Link to this message in the admin inbox.
export const inboxLink = (msg) =>
  `${siteUrl()}/admin/inbox${msg?.id ? `?open=${encodeURIComponent(msg.id)}` : ""}`;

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
      ${quoteBox(msg.message)}
      <p style="margin:16px 0 0;font-size:13px;line-height:1.6;color:${C.muted};">
        It is also saved in your <a href="${escapeHtml(inboxLink(msg))}" style="color:${C.green};">admin inbox</a>,
        where you can mark it read or archive it.
      </p>`,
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
    `Admin inbox: ${inboxLink(msg)}`,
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

// The store answered in the inbox. Written by the store, so it can quote the
// shopper's own message back to them.
export const contactReplyEmail = (msg, reply) => {
  const subject = `Re: your message to ${STORE_NAME()}`;
  const url = msg.hasAccount ? `${siteUrl()}/messages?open=${encodeURIComponent(msg._id)}` : `${siteUrl()}/shop`;
  const html = layout({
    preheader: String(reply.body).slice(0, 120),
    heading: "We replied to your message",
    intro: `Hi ${escapeHtml(safeFirstName(msg.name))}, here is our answer.`,
    body: `
      ${quoteBox(reply.body)}
      <p style="margin:18px 0 6px;font-size:13px;color:${C.muted};">You wrote:</p>
      <p style="margin:0;font-size:13px;line-height:1.6;color:${C.muted};">${paragraph(String(msg.message).slice(0, 600))}</p>`,
    buttonText: msg.hasAccount ? "Open your inbox" : "Visit the shop",
    buttonUrl: url,
    footerNote: msg.hasAccount
      ? "You can also reply to this email or answer from your Inbox on our website."
      : "Just reply to this email if you have more questions.",
  });
  const text = [
    `Hi ${safeFirstName(msg.name)},`,
    "",
    reply.body,
    "",
    "You wrote:",
    String(msg.message).slice(0, 600),
    "",
    msg.hasAccount ? `Open your inbox: ${url}` : url,
  ].join("\n");
  return { subject, html, text };
};

// The shopper answered from their Inbox: tell the store.
export const customerReplyOwnerEmail = (msg, reply) => {
  const subject = `New reply from ${msg.name} (contact inbox)`;
  const link = inboxLink({ id: msg._id });
  const html = layout({
    preheader: String(reply.body).slice(0, 120),
    heading: "New reply in your inbox",
    intro: `${escapeHtml(msg.name)} answered in your conversation.`,
    body: quoteBox(reply.body),
    buttonText: "Open the conversation",
    buttonUrl: link,
    footerNote: "Press Reply to answer by email, or answer from the admin inbox.",
  });
  const text = ["New reply in your inbox", "", `From: ${msg.name} <${msg.email}>`, "", reply.body, "", `Open the conversation: ${link}`].join("\n");
  return { subject, html, text };
};

// Never throws.
export const sendContactReplyEmail = async (msg, reply) => {
  try {
    const inbox = contactInbox();
    return await sendEmail({
      to: { email: msg.email, name: msg.name },
      ...(inbox ? { replyTo: { email: inbox, name: STORE_NAME() } } : {}),
      ...contactReplyEmail(msg, reply),
      tags: ["contact-reply"],
    });
  } catch (error) {
    console.error(" ❌ Reply email failed:", error?.message || error);
    return { sent: false, reason: "error" };
  }
};

// Never throws.
export const sendCustomerReplyNotice = async (msg, reply) => {
  try {
    const inbox = contactInbox();
    if (!inbox) return { sent: false, reason: "no-inbox" };
    return await sendEmail({
      to: { email: inbox, name: STORE_NAME() },
      replyTo: { email: msg.email, name: msg.name },
      ...customerReplyOwnerEmail(msg, reply),
      tags: ["contact-customer-reply"],
    });
  } catch (error) {
    console.error(" ❌ Reply notice failed:", error?.message || error);
    return { sent: false, reason: "error" };
  }
};

// Never throws. Resolves to { owner, autoReply }.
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

// A shopper started a conversation from the chat widget: tell the store.
// No auto-reply: the shopper is logged in and sees the conversation.
// Never throws.
export const sendChatStartedNotice = async (msg) => {
  try {
    const inbox = contactInbox();
    if (!inbox) return { sent: false, reason: "no-inbox" };
    const email = contactOwnerEmail(msg);
    return await sendEmail({
      to: { email: inbox, name: STORE_NAME() },
      replyTo: { email: msg.email, name: msg.name },
      ...email,
      subject: `New chat from ${msg.name} (support chat)`,
      tags: ["contact-chat"],
    });
  } catch (error) {
    console.error(" ❌ Chat notice failed:", error?.message || error);
    return { sent: false, reason: "error" };
  }
};
