// Mirrors the server's auth validators.

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX_BYTES = 72; // bcrypt only uses the first 72 bytes

export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export function emailError(value) {
  const v = value.trim();
  if (!v) return "Please enter your email address";
  if (!isEmail(v)) return "Please enter a valid email address, like name@example.com";
  return "";
}

export function newPasswordError(value) {
  if (!value) return "Please choose a password";
  if (value.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters`;
  if (new TextEncoder().encode(value).length > PASSWORD_MAX_BYTES) return `Use at most ${PASSWORD_MAX_BYTES} characters`;
  return "";
}

// Optional +, 8-15 digits, no leading 0 (same as the server).
export function phoneError(value) {
  const cleaned = value.trim().replace(/[^\d+]/g, "");
  if (!cleaned) return "Please enter your phone number";
  if (!/^\+?[1-9]\d{7,14}$/.test(cleaned)) return "Enter a valid number with country code, like +234 801 234 5678";
  return "";
}

export function fullnameError(value) {
  const v = value.trim();
  if (!v) return "Please enter your full name";
  if (v.length < 3) return "Your name must be at least 3 characters";
  return "";
}

// Optional on the profile page; when given, 10-300 characters (same as checkout).
export function addressError(value) {
  const v = value.trim();
  if (!v) return "";
  if (v.length < 10) return "Please enter your full address (street, city and country)";
  if (v.length > 300) return "Your address can be at most 300 characters";
  return "";
}

// 0 = too short, 1 weak, 2 fair, 3 good, 4 strong.
export function passwordStrength(value) {
  if (value.length < PASSWORD_MIN) return 0;
  let score = 1;
  if (value.length >= 12) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 0.5;
  if (/[^A-Za-z0-9]/.test(value)) score += 0.5;
  return Math.min(4, Math.floor(score));
}

// Only send people back to pages on this site.
export function safeRedirect(from, fallback = "/") {
  return typeof from === "string" && from.startsWith("/") && !from.startsWith("//") ? from : fallback;
}

export function focusFirstError(errors, order) {
  const first = order.find((name) => errors[name]);
  if (first) document.getElementById(first)?.focus();
}
