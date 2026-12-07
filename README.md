# Eagle Store

[![CI](https://github.com/codemande/eagle-store/actions/workflows/ci.yml/badge.svg)](https://github.com/codemande/eagle-store/actions/workflows/ci.yml)

A full-stack plant e-commerce app built with React, Express and Supabase. Shoppers can browse and filter the catalogue, leave reviews, keep a wishlist, pay with Stripe (test mode) and track their orders. Admins manage products and orders from a dedicated dashboard.

- **Live site:** [eagle-store-bv6e.vercel.app](https://eagle-store-bv6e.vercel.app/)
- **Admin demo:** [open the read-only admin dashboard](https://eagle-store-bv6e.vercel.app/login?demo=1) (signs you in to a shared demo admin account, no sign-up needed)

The API runs on a free Render plan, so the first request after a quiet spell can take up to a minute while the server wakes up.

## Screenshots

| Home | Shop |
| --- | --- |
| ![Home page](docs/screenshots/home.png) | ![Shop with filters](docs/screenshots/shop.png) |
| **Product page** | **Dark mode** |
| ![Product page with reviews](docs/screenshots/product.png) | ![Shop in dark mode](docs/screenshots/shop-dark.png) |

![Admin dashboard overview](docs/screenshots/admin-overview.png)

## Features

### Shopping
- Search, category and price filters, and sorting by newest, price, name or rating. Filters are stored in the URL, so every view can be bookmarked or shared.
- Product pages with stock status, quantity picker and a ratings summary.
- Reviews (1 to 5 stars, one per customer per product) with a verified-buyer badge.
- Wishlist for guests and members. A guest wishlist is merged into the account on login.
- Cart and validated checkout. Prices are always calculated on the server.

### Orders and payments
- Stripe Checkout in test mode, confirmed by webhook and on return. Without Stripe keys, a built-in demo payment step keeps checkout working.
- Order history and order detail pages with status tracking (pending, paid, shipped, delivered, cancelled).
- Transactional emails through Brevo: order confirmation (sent once per order) and shipped, delivered and cancelled updates.

### Accounts and contact
- Cookie-based authentication with access and refresh tokens.
- Sign-up verification email with a one-click link that expires after 24 hours. Logged-in shoppers can ask for a new link.
- Password reset with single-use links that expire after 20 minutes. Only a hash of each token is stored.
- Contact form that saves each message, emails the store owner and sends the customer an auto-reply. It is rate limited and has a honeypot field.
- Inbox for logged-in shoppers (`/messages`): their messages to the store, the store's replies and a reply box, with an unread count in the account menu.
- Floating support chat on every shop page: a chat button at the bottom right (with an unread badge) opens a compact chat with Eagle Store Support. It shows the shopper's latest conversation from the same inbox, refreshes itself (every 12 s while open, every minute while closed, paused in background tabs) and works as a full-screen sheet on phones. Visitors who aren't logged in are asked to log in and come back to the same page. "Write to us" buttons open it.

### Admin dashboard
- Revenue, order and product overview.
- Create, edit and delete products, with drag-and-drop image upload to Supabase Storage.
- Order management with status filters, search and status updates.
- Inbox for contact messages: unread badge, search, read/unread/archived views, replies that are emailed to the sender (and shown in their Inbox when they were logged in), archive and delete.
- A read-only demo admin: every page works, but writes are rejected, customer details are masked and no emails are sent.

### Quality
- Light and dark themes that follow the system setting.
- SEO: per-page meta tags, Open Graph, JSON-LD, and `sitemap.xml` and `robots.txt` generated at build time.
- Security: httpOnly cookies, server-side role checks, Helmet, rate limiting and server-side validation.
- Automated tests (API, React components and a browser checkout run) on every push via GitHub Actions. None of them need a database or email account.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Client | React 19, Vite 7, React Router 7, Axios, lucide-react, react-icons |
| Server | Node.js, Express 5, JSON Web Tokens, express-validator, Helmet, express-rate-limit, Multer |
| Database and storage | Supabase (PostgreSQL, Storage) |
| Payments | Stripe Checkout (test mode) |
| Email | Brevo transactional API |
| Hosting | Vercel (client), Render (API), Supabase, all on free plans |

## Project structure

```
Eagle-Store/
├── client/              React app
│   ├── src/admin/       Admin dashboard
│   ├── src/components/  Shared UI components
│   ├── src/pages/       Route pages
│   ├── src/services/    API client and service modules
│   ├── e2e/             Playwright browser test
│   └── vercel.json      SPA rewrites and the /api proxy
├── server/              Express API (/api/v1)
│   ├── src/             Routes, controllers, models, middlewares, utils
│   ├── scripts/         Database setup, seeding and email test scripts
│   └── tests/           API tests (node:test)
├── .github/workflows/   CI (GitHub Actions)
├── supabase/            Schema, migrations and optional demo data
├── docs/screenshots/    README images
├── render.yaml          Render Blueprint for the API
└── DEPLOY.md            Deployment guide
```

## Getting started

### Prerequisites

- Node.js 22.12 or newer
- A free [Supabase](https://supabase.com) project
- Optional: [Stripe](https://dashboard.stripe.com/register) (test mode) and [Brevo](https://www.brevo.com) for email

### 1. Create the database

In Supabase, open **SQL Editor > New query**, paste [`supabase/schema.sql`](supabase/schema.sql) and run it. The script is idempotent.

Alternatively, set `DATABASE_URL` in `server/.env` to the Session pooler connection string and run `npm run db:setup` from `server/`.

### 2. Configure environment variables

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

**Server (`server/.env`)**

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | API port (default `4100`) |
| `NODE_ENV` | No | `development` or `production` |
| `CLIENT_URL` | Yes | Comma-separated origins allowed to call the API |
| `SUPABASE_URL` | Yes | Supabase Project URL (not the Postgres connection string) |
| `SUPABASE_SECRET_KEY` | Yes | Supabase secret key (`sb_secret_...`) |
| `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET` | Yes | Random secrets, e.g. from `openssl rand -hex 32` |
| `ACCESS_TOKEN_EXPIRY`, `REFRESH_TOKEN_EXPIRY` | Yes | Token lifetimes (default `1d` and `10d`) |
| `DATABASE_URL` | No | Session pooler connection string, used only by `npm run db:setup` |
| `STRIPE_SECRET_KEY` | No | Stripe test key (`sk_test_...`). Without it, the demo payment step is used |
| `STRIPE_WEBHOOK_SECRET` | No | Stripe webhook signing secret (`whsec_...`) |
| `BREVO_API_KEY` | No | Brevo API key (`xkeysib-...`). Without it, emails are skipped and logged |
| `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME` | With Brevo | Verified Brevo sender and display name |
| `SITE_URL` | No | Public site URL for links in emails (defaults to the first `CLIENT_URL`) |
| `EMAIL_LOGO_URL` | No | Public https URL of the logo shown in emails |
| `CONTACT_TO_EMAIL` | No | Contact form recipient (defaults to `MAIL_FROM_EMAIL`) |
| `FORGOT_PASSWORD_REDIRECT_URL` | No | Password reset page URL (defaults to `SITE_URL` + `/reset-password`) |
| `ENABLE_DEMO_ADMIN` | No | `true` enables the read-only admin demo (run `supabase/demo-admin.sql` first) |
| `DEMO_ADMIN_EMAIL`, `DEMO_SESSION_HOURS` | No | Demo account email and session length (default 2 hours) |
| `SUPABASE_PRODUCT_BUCKET` | No | Storage bucket for product images (default `product-images`) |
| `TRUST_PROXY` | No | Proxy hops in front of the API (use `2` on Render behind Vercel) |

**Client (`client/.env`)**

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | Yes | API base URL (default `http://localhost:4100`) |
| `VITE_SITE_URL` | Yes | Public site URL used for canonical links, link previews and the sitemap |
| `VITE_USE_API_PROXY` | Production | `true` routes API calls through the Vercel `/api` proxy |

Secrets belong in `server/.env` only. Never put them in `client/` or commit them.

### 3. Run locally

```bash
# Terminal 1: API on http://localhost:4100
cd server
npm install
npm run seed
npm run dev

# Terminal 2: client on http://localhost:5173
cd client
npm install
npm run dev
```

### 4. Create an admin

Sign up on the site, then run [`supabase/make-admin.sql`](supabase/make-admin.sql) with your email. The **Admin dashboard** link then appears in the account menu.

### Optional SQL scripts

| Script | Purpose |
| --- | --- |
| `supabase/demo-admin.sql` | Creates the read-only demo admin account |
| `supabase/demo-reviews.sql` | Adds sample reviews |
| `supabase/demo-stock.sql` | Adds sample stock levels |
| `supabase/storage-bucket.sql` | Creates the image bucket manually (the server normally creates it) |
| `supabase/add-*.sql`, `shop-features.sql`, `contact-messages.sql`, `contact-inbox.sql`, `support-chat.sql` | Migrations for databases created before these features existed |

## Scripts

| Location | Command | Description |
| --- | --- | --- |
| `client/` | `npm run dev` | Start the Vite dev server |
| `client/` | `npm run build` | Production build, including `sitemap.xml` and `robots.txt` |
| `client/` | `npm run lint` | Run ESLint |
| `client/` | `npm test` | Run the component and unit tests (Vitest) |
| `client/` | `npm run e2e` | Run the browser checkout test (Playwright) |
| `client/` | `npm run preview` | Preview the production build |
| `server/` | `npm run dev` | Start the API with file watching |
| `server/` | `npm start` | Start the API |
| `server/` | `npm run seed` | Seed the product catalogue (idempotent) |
| `server/` | `npm run db:setup` | Apply `supabase/schema.sql` via `DATABASE_URL` (add `-- --check` to only report) |
| `server/` | `npm run email:test -- you@example.com` | Send a test email through Brevo |
| `server/` | `npm test` | Run the API tests |

## Payments

Use the Stripe test card `4242 4242 4242 4242` with any future expiry date and any CVC. No real money is charged. Prices are in USD and shipping is free.

To receive webhooks locally:

```bash
stripe listen --forward-to localhost:4100/api/v1/payments/webhook
```

Without `STRIPE_SECRET_KEY`, checkout uses a clearly labelled demo payment page instead.

## Emails

Sign-up verification, order, password reset and contact emails are sent through Brevo's free plan (about 300 emails a day).

1. Verify a sender in Brevo under **Senders, Domains & Dedicated IPs**.
2. Create an API key under **SMTP & API > API Keys**. It starts with `xkeysib-`; SMTP keys (`xsmtpsib-`) do not work.
3. Set `BREVO_API_KEY`, `MAIL_FROM_EMAIL` and `MAIL_FROM_NAME`, then restart the server.
4. Run `npm run email:test -- you@example.com` from `server/` to check the setup.

Email failures are logged and never block a sign-up, a payment or a status change. In development without Brevo, verification and password reset links are printed to the server log.

## Testing

Every push and pull request to `main` runs the [CI workflow](.github/workflows/ci.yml): client lint, tests and build, the API tests, then the browser test. No secrets are needed.

| Suite | Command | What it covers |
| --- | --- | --- |
| API (`node:test`) | `cd server && npm test` | Checkout with server-side pricing, stock and demo payment; order access rules; order emails sent once per status change; admin-only product changes; review rules and verified buyers; contact form; admin and shopper inbox; support chat; sign-up verification email; password reset; read-only demo admin |
| Client (Vitest + Testing Library) | `cd client && npm test` | Cart (add, update, remove, repairing old saved carts), shop filters in the URL, login and sign-up validation with accessible error messages, toast notifications, support chat (login prompt, sending, keyboard and polling) |
| Browser (Playwright) | `cd client && npm run e2e` | Shop, add to cart, log in, check out and pay with the demo payment; open the support chat logged out, log in and send a message |

The API tests and the browser test run the real Express app against an in-memory Supabase mock and a fake Brevo API, so no database, keys or network access are needed. The browser test starts its own API on port 4101 and Vite on port 5174, so your dev servers can keep running. Before the first browser run, install Chromium once with `cd client && npx playwright install chromium`.

## Deployment

The app runs on free plans: the client on Vercel, the API on Render (`render.yaml`) and the database on Supabase. See [DEPLOY.md](DEPLOY.md) for the step-by-step guide.

Free Render services sleep after 15 idle minutes, and free Supabase projects pause after about a week of inactivity. DEPLOY.md explains how to keep both awake.

## License

Released under the [MIT License](LICENSE).
