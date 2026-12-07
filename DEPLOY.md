# Deployment

Eagle Store runs entirely on free plans. The live site is [eagle-store-bv6e.vercel.app](https://eagle-store-bv6e.vercel.app/).

| Component | Host | Notes |
| --- | --- | --- |
| Client (`client/`) | Vercel (Hobby) | `client/vercel.json` rewrites routes to the SPA and proxies `/api/*` to Render |
| API (`server/`) | Render (free web service) | Defined in `render.yaml`. Sleeps after 15 idle minutes |
| Database and storage | Supabase (free) | Pauses after about a week without activity |
| Payments | Stripe (test mode) | No real money |
| Email | Brevo (free, about 300 emails a day) | Optional |

**Why the `/api` proxy:** the client and API are on different domains, and Safari blocks third-party cookies. Routing API calls through the client's own domain keeps the auth cookies first-party.

## 1. Database

In Supabase, open **SQL Editor > New query** and run each script (all are idempotent):

1. `supabase/schema.sql`, if the tables don't exist yet
2. `supabase/demo-admin.sql`, for the read-only admin demo
3. Optional: `supabase/demo-reviews.sql` and `supabase/demo-stock.sql` for sample data

## 2. API on Render

In Render, choose **New > Blueprint**, connect the repository and apply it. Render reads `render.yaml` and prompts for these values:

| Variable | Value |
| --- | --- |
| `CLIENT_URL` | Vercel URL without a trailing slash, e.g. `https://eagle-store-bv6e.vercel.app`. Use a placeholder on the first deploy and update it in step 4 |
| `SITE_URL` | Same as `CLIENT_URL`. Links in emails (verify email, reset password, orders) point here |
| `SUPABASE_URL` | Supabase Project URL |
| `SUPABASE_SECRET_KEY` | Supabase secret key (`sb_secret_...`) |
| `BREVO_API_KEY` | Brevo API key, or empty to disable email |
| `MAIL_FROM_EMAIL` | Verified Brevo sender |
| `STRIPE_SECRET_KEY` | Stripe test key (`sk_test_...`), or empty for the demo payment step |
| `STRIPE_WEBHOOK_SECRET` | Leave empty until step 5 |

`render.yaml` sets the rest: `NODE_VERSION=22`, `NODE_ENV=production`, `TRUST_PROXY=2`, generated JWT secrets, token expiries, `MAIL_FROM_NAME` and `ENABLE_DEMO_ADMIN=true`.

Optional variables can be added under **Environment**: `CONTACT_TO_EMAIL`, `EMAIL_LOGO_URL` and `DEMO_SESSION_HOURS`. All email, including the sign-up verification email, goes through Brevo's HTTP API, so Render's block on SMTP ports doesn't matter.

Once deployed, `https://<service>.onrender.com/api/v1/healthcheck` should respond with `Server is running`. If the service is not named `eagle-store-api`, update the destination URL in `client/vercel.json`.

## 3. Client on Vercel

In Vercel, choose **Add New > Project**, import the repository and set **Root Directory** to `client`. Add these environment variables:

| Variable | Value |
| --- | --- |
| `VITE_USE_API_PROXY` | `true` |
| `VITE_API_URL` | Render URL, used to list products in the sitemap at build time |
| `VITE_SITE_URL` | Vercel URL, e.g. `https://eagle-store-bv6e.vercel.app` |

Vite inlines variables at build time, so redeploy after changing any of them.

## 4. Connect the client and API

In Render, set `CLIENT_URL` and `SITE_URL` to the Vercel URL and redeploy.

## 5. Stripe webhook

Only needed with a Stripe key. In the Stripe dashboard (test mode), go to **Developers > Webhooks > Add endpoint**:

- **URL:** `https://<service>.onrender.com/api/v1/payments/webhook` (directly to Render, not through Vercel)
- **Events:** `checkout.session.completed` and `checkout.session.async_payment_succeeded`

Add the signing secret (`whsec_...`) to Render as `STRIPE_WEBHOOK_SECRET` and redeploy. Without it, payments are still confirmed when the customer returns to the site.

## 6. Brevo IP restrictions

Render's outbound IPs are shared and can change. If the logs show an "unrecognised IP address" error from Brevo, open Brevo **Settings > Security > Authorized IPs** and deactivate IP blocking.

## Keeping the services awake

Create a free [UptimeRobot](https://uptimerobot.com) HTTP(s) monitor for `https://<service>.onrender.com/api/v1/healthcheck?db=1` with a 5-minute interval. This keeps Render awake and, because `?db=1` performs a database read, stops Supabase from pausing. The health check is excluded from rate limiting.

One always-on service uses about 744 of Render's 750 free monthly hours, so run only this service on the free plan. While the API wakes from sleep, the client shows a "Waking up the server" notice.

## Verification checklist

1. The home and shop pages list products.
2. Sign up with a real address: the "Verify your email" email arrives and its button opens the site and shows "Email verified". Then log out, log in and refresh: the session persists, including in Safari and on mobile.
3. Check out with `4242 4242 4242 4242`: the order shows as paid in My Orders and the confirmation email arrives.
4. Log out and click **Try the admin demo**: the dashboard opens with the read-only banner, customer details are masked and changes are rejected.
5. As a real admin, change an order status: the update saves and the email is sent.
6. `https://<site>/sitemap.xml` lists the product pages.

The admin demo opens directly at `https://<site>/login?demo=1` ([live demo](https://eagle-store-bv6e.vercel.app/login?demo=1)). Plain `/admin` asks visitors to log in first.

## Disabling the admin demo

Set `ENABLE_DEMO_ADMIN=false` on Render. The button disappears and active demo sessions end immediately.
