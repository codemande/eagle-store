import { SITE_NAME } from "../../seo/site";

// "14:05" today, "Mon" this week, "Dec 3" this year, else "Dec 3, 2025".
export const shortDate = (iso, now = new Date()) => {
  if (!iso) return "";
  const d = new Date(iso);
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const days = (now - d) / 86_400_000;
  if (days >= 0 && days < 6) return d.toLocaleDateString(undefined, { weekday: "short" });
  const opts = { month: "short", day: "numeric" };
  if (d.getFullYear() !== now.getFullYear()) opts.year = "numeric";
  return d.toLocaleDateString(undefined, opts);
};

export const fullDate = (iso) =>
  iso
    ? new Date(iso).toLocaleString(undefined, {
        weekday: "short",
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "";

export const initials = (name) =>
  String(name || "?")
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

export const firstName = (name) => String(name || "").trim().split(/\s+/)[0] || "there";

// mailto: link with the subject filled in and the original message quoted.
export const replyLink = (msg, storeName = SITE_NAME) => {
  const subject = `Re: your message to ${storeName}`;
  const quoted = String(msg.message || "")
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join("\n");
  const body = `Hi ${firstName(msg.name)},\n\n\n\nOn ${fullDate(msg.createdAt)}, ${msg.name} wrote:\n${quoted}\n`;
  return `mailto:${encodeURIComponent(msg.email).replace("%40", "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};
