// Shared read-only demo admin (off unless ENABLE_DEMO_ADMIN=true).
// - Only an account with role "demo_admin" can be used, so a real admin is never exposed.
// - Session: one access-token cookie for DEMO_SESSION_HOURS, no refresh token.
// - All writes are rejected in verifyJWT (403 DEMO_READ_ONLY).
// - Customer personal data is masked.

export const DEMO_ROLE = "demo_admin";
export const DEMO_READ_ONLY_CODE = "DEMO_READ_ONLY";
export const DEMO_READ_ONLY_MESSAGE =
  "Demo mode is read-only: changes aren't saved. Everything else works just like the real dashboard.";

const DEFAULT_DEMO_EMAIL = "demo-admin@eaglestore.example";

export const isDemoEnabled = () =>
  String(process.env.ENABLE_DEMO_ADMIN || "").trim().toLowerCase() === "true";

export const demoAdminEmail = () =>
  (process.env.DEMO_ADMIN_EMAIL || DEFAULT_DEMO_EMAIL).trim().toLowerCase();

export const demoSessionHours = () => {
  const hours = Number(process.env.DEMO_SESSION_HOURS);
  return Number.isFinite(hours) && hours > 0 && hours <= 24 ? hours : 2;
};

export const describeDemoMode = () =>
  isDemoEnabled()
    ? `Admin demo: ON ("Try the admin demo" on the login page, account ${demoAdminEmail()}; needs supabase/demo-admin.sql)`
    : "Admin demo: OFF (set ENABLE_DEMO_ADMIN=true in server/.env and restart to show the button)";

export const isDemoUser = (user) => user?.role === DEMO_ROLE;

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
export const isReadRequest = (req) => READ_METHODS.has(req.method);

// Masking: the demo account is public, so personal data is hidden.

export const maskEmail = (email) => {
  if (typeof email !== "string" || !email.includes("@")) return "hidden@example.com";
  const [name, domain] = email.split("@");
  const tld = domain.includes(".") ? domain.slice(domain.lastIndexOf(".")) : "";
  return `${name.slice(0, 1)}•••@•••${tld}`;
};

export const maskName = (name) => {
  if (typeof name !== "string" || !name.trim()) return "Customer";
  const parts = name.trim().split(/\s+/);
  const first = parts[0];
  const lastInitial = parts.length > 1 ? ` ${parts[parts.length - 1][0].toUpperCase()}.` : "";
  return `${first}${lastInitial}`;
};

export const maskPhone = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 2 ? `•••• ${digits.slice(-2)}` : "••••";
};

const HIDDEN = "Hidden in demo mode";

const maskAddress = (address) => {
  if (!address || typeof address !== "object") return address ?? null;
  const out = {};
  for (const [key, value] of Object.entries(address)) {
    if (key === "name" || key === "fullname" || key === "fullName") out[key] = maskName(value);
    else if (key === "email") out[key] = maskEmail(value);
    else if (key === "phone") out[key] = maskPhone(value);
    else out[key] = typeof value === "string" ? HIDDEN : value;
  }
  return out;
};

export const maskOrder = (order) => {
  if (!order) return order;
  const copy = { ...order };
  if (copy.customer) {
    copy.customer = {
      ...copy.customer,
      fullname: maskName(copy.customer.fullname),
      email: maskEmail(copy.customer.email),
    };
  }
  if ("shippingAddress" in copy) copy.shippingAddress = maskAddress(copy.shippingAddress);
  if ("paymentReference" in copy) copy.paymentReference = copy.paymentReference ? "hidden" : null;
  if ("customerEmail" in copy) copy.customerEmail = maskEmail(copy.customerEmail);
  return copy;
};

export const maskOrdersFor = (user, orders) =>
  isDemoUser(user) ? orders.map(maskOrder) : orders;

// Contact messages are written by real visitors, so the demo hides the text too.
export const DEMO_HIDDEN_MESSAGE =
  "The message text is hidden in demo mode to protect the sender's privacy.";

export const maskContactMessage = (message) => {
  if (!message) return message;
  return {
    ...message,
    name: maskName(message.name),
    email: maskEmail(message.email),
    phone: message.phone ? maskPhone(message.phone) : null,
    message: DEMO_HIDDEN_MESSAGE,
  };
};
