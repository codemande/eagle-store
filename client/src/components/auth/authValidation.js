// Form rules for the sign-in pages. They match the server's checks, so
// people see the problem before the form is sent.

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

// Same cleaning and pattern as the server: digits with an optional +,
// 8 to 15 digits, not starting with 0 after the +.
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

// Focus the first field with an error, in the order given.
export function focusFirstError(errors, order) {
  const first = order.find((name) => errors[name]);
  if (first) document.getElementById(first)?.focus();
}
