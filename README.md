# Eagle Store

A full-stack plant shop: browse and filter plants, read reviews, save a wishlist, check out with Stripe (test mode), track orders, and manage the whole catalogue from an admin dashboard.

**Live demo:** _coming soon_ <!-- replace with the Vercel URL -->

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

**Admin dashboard** (`/admin`, admins only)
- Overview of revenue, orders and products.
- Add, edit and delete products, with drag-and-drop photo upload to Supabase Storage.
- Order list with status tabs, search and status updates.

**Quality**
- Light and dark mode that follows the device setting.
- SEO: per-page titles and meta tags, plus `sitemap.xml` and `robots.txt` generated at build time.
- Security: login in httpOnly cookies only, admin checks on the server, Helmet headers, rate limits and server-side input validation.

## Tech stack

| Part | Tools |
| --- | --- |
| Client | React 19, Vite 7, React Router 7, Axios, MUI icons |
| Server | Node.js, Express 5, JWT, express-validator, Helmet, express-rate-limit, Multer |
| Database and storage | Supabase (Postgres and Storage), free plan |
| Payments | Stripe Checkout (test mode) |
| Email | Nodemailer with a Mailtrap sandbox |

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
- Optional: a free [Stripe](https://dashboard.stripe.com/register) account (test mode) and a [Mailtrap](https://mailtrap.io) sandbox for emails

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
| `MAILTRAP_SMTP_*` | Mailtrap > Email Testing > SMTP settings |
| `STRIPE_SECRET_KEY` | Optional. Stripe > Developers > API keys (`sk_test_...` only) |
| `STRIPE_WEBHOOK_SECRET` | Optional. From `stripe listen` or your webhook endpoint (`whsec_...`) |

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

## Deployment

**Client on Vercel:** set the root directory to `client` and add `VITE_API_URL` (your API URL) and `VITE_SITE_URL` (your site URL). `client/vercel.json` already handles page routing.

**Server on Render:** create a Web Service with root directory `server`, build command `npm install` and start command `npm start`. Add the variables from `server/.env`, plus `NODE_ENV=production` and `CLIENT_URL` set to your Vercel URL. In Stripe, add a webhook to `https://<your-api>/api/v1/payments/webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`.

Free Supabase projects pause after about a week without activity. Restore it from the dashboard if the API stops connecting.
