// Stripe Checkout when STRIPE_SECRET_KEY is set; otherwise the built-in demo payment step.

let stripeClient = null;
let stripeLoadFailed = false;

const clean = (value) => String(value ?? "").trim().replace(/^["']|["']$/g, "");

export const stripeSecretKey = () => clean(process.env.STRIPE_SECRET_KEY);
export const stripeWebhookSecret = () => clean(process.env.STRIPE_WEBHOOK_SECRET);

export const paymentMode = () => {
  const key = stripeSecretKey();
  if (!key || stripeLoadFailed) return "demo";
  return /^(sk|rk)_(test|live)_/.test(key) ? "stripe" : "demo";
};

export const isLiveKey = () => /^(sk|rk)_live_/.test(stripeSecretKey());

// Lazy import so a missing package or key never prevents startup.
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

// Logged once at startup.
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

// Stripe return URL: the first CLIENT_URL.
export const clientBaseUrl = () => {
  const first = (process.env.CLIENT_URL || "")
    .split(",")
    .map((url) => url.trim().replace(/\/+$/, ""))
    .find(Boolean);
  return first || "http://localhost:5173";
};

export const CURRENCY = "usd";

// Integer cents to avoid floating-point rounding.
export const toCents = (amount) => Math.round(Number(amount) * 100);
export const fromCents = (cents) => Number((cents / 100).toFixed(2));
