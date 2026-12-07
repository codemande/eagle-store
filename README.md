# Eagle Store

A full-stack plant shop: browse and filter plants, read reviews, save a wishlist, check out with Stripe (test mode), track orders, and manage the whole catalogue from an admin dashboard.

**Live demo:** _coming soon_ <!-- replace with the Vercel URL -->

**Try the admin dashboard:** _coming soon_ <!-- replace with https://<your-site>/login?demo=1 --> (opens a read-only demo admin, no sign-up needed)

<!--
Screenshots: add images to docs/screenshots/ and uncomment.
![Shop](docs/screenshots/shop.png)
![Admin dashboard](docs/screenshots/admin.png)
-->

## Features

**Shopping**
- Shop page with search, category and price filters, and sorting (newest, price, name, top rated). Filters live in the URL, so any view can be bookmarked or shared.
- Product pages with photo, stock label, quantity picker and a ratings summary.
- Reviews: 1 to 5 stars, one per shopper per plant, editable, with a "Verified buyer" badge for people who bought it.
- Wishlist that works logged out and moves to the account after login.
- Cart and checkout with form validation. Prices are always worked out on the server.

**Orders and payments**
- Stripe Checkout in test mode, confirmed by webhook. Without Stripe keys, a clearly labelled demo payment step keeps the site working.
- My Orders and order detail pages with live status (pending, paid, shipped, delivered, cancelled).
- Order confirmation emails (receipt with items, total, address and a link to the order) sent once per paid order through Brevo, plus "shipped", "delivered" and "cancelled" updates.

**Accounts and contact**
- Forgot password: a branded reset email with a single-use link that expires in 20 minutes (only a hash of the token is stored), plus a "your password was changed" notice.
- Working contact form: validated, saved to the database, emailed to the store owner (Reply goes straight to the shopper) with a short auto-reply, rate-limited and with a hidden spam trap.

**Admin dashboard** (`/admin`, admins only)
- "Try the admin demo" on the login page opens the dashboard as a shared read-only demo admin: every page works, but the server refuses every change, masks customer details and sends no emails.
- Overview of revenue, orders and products.
- Add, edit and delete products, with drag-and-drop photo upload to Supabase Storage.
- Order list with status tabs, search and status updates.

**Quality**
- Light and dark mode that follows the device setting.
- SEO: per-page titles and meta tags, plus `sitemap.xml` and `robots.txt` generated at build time.
- Security: login in httpOnly cookies only, admin checks on the server, Helmet headers, rate limits and server-side input validation.
- API tests for the contact form, password reset, the read-only demo admin and the health check (`npm test` in `server/`, no database or email account needed).

## Tech stack

| Part | Tools |
| --- | --- |
| Client | React 19, Vite 7, React Router 7, Axios, lucide-react and react-icons |
| Server | Node.js, Express 5, JWT, express-validator, Helmet, express-rate-limit, Multer |
| Database and storage | Supabase (Postgres and Storage), free plan |
| Payments | Stripe Checkout (test mode) |
| Email | Brevo transactional API (order, password reset and contact emails), Nodemailer with a Mailtrap sandbox (sign-up verification) |

## Project structure

```
Eagle-Store/
├── client/      React app (pages, components, admin dashboard)
├── server/      Express API at /api/v1
│   ├── src/     routes, controllers, models, middlewares
│   └── scripts/ db:setup and seed scripts
└── supabase/    SQL files (schema.sql creates everything)
```

## Getting started

### Prerequisites

- Node.js 20 or newer
- A free [Supabase](https://supabase.com) project
- Optional: a free [Stripe](https://dashboard.stripe.com/register) account (test mode), a free [Brevo](https://www.brevo.com) account for emails and a [Mailtrap](https://mailtrap.io) sandbox for the sign-up verification email

### 1. Set up the database

In the Supabase dashboard open **SQL Editor > New query**, paste all of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. It creates every table and is safe to run again.

Alternatively, put the **Session pooler** connection string in `server/.env` as `DATABASE_URL` and run `npm run db:setup` from `server/`.

### 2. Configure environment variables

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

| Variable (`server/.env`) | Where to get it |
| --- | --- |
| `SUPABASE_URL` | Project Settings > Data API > Project URL |
| `SUPABASE_SECRET_KEY` | Project Settings > API Keys > Secret key (`sb_secret_...`) |
| `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET` | Run `openssl rand -hex 32` once for each |
| `MAILTRAP_SMTP_*` | Optional. Mailtrap > Email Testing > SMTP settings (sign-up verification email only) |
| `STRIPE_SECRET_KEY` | Optional. Stripe > Developers > API keys (`sk_test_...` only) |
| `STRIPE_WEBHOOK_SECRET` | Optional. From `stripe listen` or your webhook endpoint (`whsec_...`) |
| `BREVO_API_KEY` | Optional. Brevo > SMTP & API > **API Keys** tab (`xkeysib-...`, not the SMTP key). Turns on order emails |
| `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME` | A sender verified in Brevo > Senders, and the name shoppers see |
| `CONTACT_TO_EMAIL` | Optional. Where contact form messages go (defaults to `MAIL_FROM_EMAIL`) |

The defaults in `client/.env` already point at the local API. Keep the secret keys in `server/.env` only, never in `client/` or git.

### 3. Run it

```bash
# Terminal 1: API on http://localhost:4100
cd server
npm install
npm run seed   # adds the sample plants
npm run dev

# Terminal 2: site on http://localhost:5173
cd client
npm install
npm run dev
```

### 4. Make yourself an admin

Sign up on the site, then run the line in [`supabase/make-admin.sql`](supabase/make-admin.sql) in the SQL Editor with your email. The **Admin dashboard** link then appears in the account menu.

## Testing payments

Use Stripe's test card **4242 4242 4242 4242** with any future date, any CVC and any postcode. No real money is charged. Prices are in US dollars and shipping is free.

To confirm payments by webhook on your computer, run this alongside the server:

```bash
stripe listen --forward-to localhost:4100/api/v1/payments/webhook
```

## Order emails

When an order is paid, the buyer gets a confirmation email with the items, total, shipping address and a link to the order. Admins marking an order shipped, delivered or cancelled sends a short update too (once per change; saving the same status again sends nothing). The cancelled email says plainly whether any money was taken: demo and Stripe test payments never charge real money. Emails go through [Brevo](https://www.brevo.com)'s free plan (about 300 emails a day).

1. Create a free Brevo account and add a sender under **Senders, Domains & Dedicated IPs > Senders** (Brevo emails you a code to verify it).
2. Create an API key under **SMTP & API**, on the **API Keys** tab. It starts with `xkeysib-`. (A key from the **SMTP** tab starts with `xsmtpsib-` and will not work.)
3. Put `BREVO_API_KEY`, `MAIL_FROM_EMAIL` and `MAIL_FROM_NAME` in `server/.env` and restart the server (`npm run dev` does not reload `.env` changes by itself). The server log says `Emails: Brevo, sending as ...`.
   Check the setup without placing an order: `npm run email:test -- you@example.com` (from `server/`) prints exactly what Brevo answered.
4. For existing databases, run [`supabase/add-order-email-column.sql`](supabase/add-order-email-column.sql) once. It adds `orders.confirmation_sent_at`, which makes sure each confirmation is sent once even when the Stripe webhook and the return page confirm the payment at the same time.

The emails use the store's own look: the plant logo, the green brand colours and the "EAGLE STORE" wordmark, with links back to the shop. Mail apps load the logo from the internet, so set `SITE_URL` to your live site (or `EMAIL_LOGO_URL` to any public https copy of the logo). On localhost the logo is left out and the wordmark shows on its own.

Without a Brevo key the store works as before and logs `Email NOT sent` with the reason instead. An email failure never blocks a payment or a status change; it is only logged. Senders on free addresses like Gmail may land in spam: verifying your own domain in Brevo fixes that. If the log says Brevo blocked an IP address (common on Render, whose IPs change), allow it or turn IP blocking off under **Security > Authorised IPs** in Brevo.

## Password reset and contact form

Both use the same Brevo setup as the order emails.

- **Forgot password:** "Forgot password?" on the login page opens `/forgot-password`. The email links to `/reset-password/<token>` on `SITE_URL` (or the first `CLIENT_URL`). The link works once, expires in 20 minutes, and a newer request replaces it. Resetting logs the account out everywhere and sends a "password changed" notice. The page always answers the same way, so it never reveals which emails have accounts. Without Brevo, the reset link is printed in the server log (development only) so you can still test it.
- **Contact form:** run [`supabase/contact-messages.sql`](supabase/contact-messages.sql) once (it is also in `schema.sql`). Messages are saved to the `contact_messages` table (Supabase **Table Editor**), emailed to `CONTACT_TO_EMAIL` (or `MAIL_FROM_EMAIL`) with Reply set to the shopper, and the shopper gets a short confirmation. Limited to 5 messages an hour per visitor.

## Running the tests

```bash
cd server
npm test
```

The tests start the real API with an in-memory stand-in for Supabase and a fake Brevo, so they need no database, keys or internet.

## Deployment

Free hosting: the site on Vercel, the API on Render (`render.yaml`), the database on Supabase. [DEPLOY.md](DEPLOY.md) has the step-by-step guide with every environment variable, the Stripe webhook, keeping the free server awake and a test checklist.

Free Supabase projects pause after about a week without activity. Restore it from the dashboard if the API stops connecting.
