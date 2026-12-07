// "Try the admin demo": one shared, READ-ONLY admin account that visitors of
// the live portfolio site can use to look around the dashboard.
//
// Switched OFF unless the server has ENABLE_DEMO_ADMIN=true. Then:
//   - POST /api/v1/auth/demo-login logs the visitor in as the account whose
//     email is DEMO_ADMIN_EMAIL, but ONLY if that account's role is
//     "demo_admin" (supabase/demo-admin.sql creates it). A real admin account
//     can never be reached this way, even by a typo in the env var.
//   - The account has no usable password and no refresh token: the session is
//     one access-token cookie that lasts DEMO_SESSION_HOURS (default 2).
//   - Every write it tries (POST, PUT, PATCH, DELETE on any logged-in route)
//     is refused in verifyJWT with 403 and code DEMO_READ_ONLY, so it can't
//     change products, orders or reviews, upload photos, or send any email.
//   - Customer names, emails, phones and addresses are masked in what it sees.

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

// One line for the server's startup log.
export const describeDemoMode = () =>
  isDemoEnabled()
    ? `Admin demo: ON ("Try the admin demo" on the login page, account ${demoAdminEmail()}; needs supabase/demo-admin.sql)`
    : "Admin demo: OFF (set ENABLE_DEMO_ADMIN=true in server/.env and restart to show the button)";

export const isDemoUser = (user) => user?.role === DEMO_ROLE;

// Reading never changes anything; every other method is a write.
const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
export const isReadRequest = (req) => READ_METHODS.has(req.method);

// ------------------------------------------------------------- masking
// The demo account is shared with the whole internet, so it must not show
// real shoppers' personal details.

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

// Returns a copy of an order that is safe to show to the demo account.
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
