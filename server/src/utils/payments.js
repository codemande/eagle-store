// Payment settings, read from server/.env.
//
// With STRIPE_SECRET_KEY set (a TEST key, sk_test_...), checkout sends the
// shopper to Stripe's hosted payment page. Without it the store still works:
// orders go through a clearly labelled "demo payment" step instead, so the
// site never breaks just because Stripe isn't set up.

let stripeClient = null;
let stripeLoadFailed = false;

const clean = (value) => String(value ?? "").trim().replace(/^["']|["']$/g, "");

export const stripeSecretKey = () => clean(process.env.STRIPE_SECRET_KEY);
export const stripeWebhookSecret = () => clean(process.env.STRIPE_WEBHOOK_SECRET);

// "stripe" when a usable secret key is set, otherwise "demo".
export const paymentMode = () => {
  const key = stripeSecretKey();
  if (!key || stripeLoadFailed) return "demo";
  return /^(sk|rk)_(test|live)_/.test(key) ? "stripe" : "demo";
};

export const isLiveKey = () => /^(sk|rk)_live_/.test(stripeSecretKey());

// Loads the Stripe library only when it is needed, so a missing
// `npm install` or a missing key never stops the server from starting.
export const getStripe = async () => {
  if (paymentMode() !== "stripe") return null;
  if (stripeClient) return stripeClient;
  try {
    const { default: Stripe } = await import("stripe");
    stripeClient = new Stripe(stripeSecretKey());
    return stripeClient;
  } catch (error) {
    stripeLoadFailed = true;
    console.error(
      " ❌ STRIPE_SECRET_KEY is set but the stripe package is not installed. " +
      "Run `npm install` in the server folder. Using demo payments until then.",
      error.message
    );
    return null;
  }
};

// Logged once at startup so the developer can see which mode is on.
export const describePaymentMode = () => {
  const key = stripeSecretKey();
  if (!key) {
    return "Payments: DEMO mode (no STRIPE_SECRET_KEY in server/.env). Orders are marked paid by a fake payment step.";
  }
  if (paymentMode() !== "stripe") {
    return "Payments: DEMO mode. STRIPE_SECRET_KEY does not look like a Stripe secret key (it should start with sk_test_).";
  }
  const parts = [`Payments: Stripe ${isLiveKey() ? "LIVE" : "TEST"} mode.`];
  if (isLiveKey()) parts.push("WARNING: this is a live key and will charge real cards. Use an sk_test_ key for this demo store.");
  if (!stripeWebhookSecret()) {
    parts.push("No STRIPE_WEBHOOK_SECRET: orders are confirmed when the shopper returns to the site (the webhook is optional but recommended).");
  }
  return parts.join(" ");
};

// The website address Stripe sends shoppers back to after paying.
// CLIENT_URL may list several sites; the first one is used.
export const clientBaseUrl = () => {
  const first = (process.env.CLIENT_URL || "")
    .split(",")
    .map((url) => url.trim().replace(/\/+$/, ""))
    .find(Boolean);
  return first || "http://localhost:5173";
};

export const CURRENCY = "usd";

// Money is handled in cents (whole numbers) to avoid rounding errors.
export const toCents = (amount) => Math.round(Number(amount) * 100);
export const fromCents = (cents) => Number((cents / 100).toFixed(2));
