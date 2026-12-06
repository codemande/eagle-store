# Eagle Store

A plant shop built as a portfolio project.

- `client/`: React 19 + Vite single-page app
- `server/`: Express 5 API at `/api/v1`, JWT auth in httpOnly cookies, emails through Mailtrap
- `supabase/`: Postgres schema for the free Supabase plan

The database is Supabase (Postgres) on the **free plan**. The server talks to it
with `@supabase/supabase-js` using the project's **secret key**, which lives only
in `server/.env`. The browser never talks to Supabase directly.

## 1. Create the Supabase project (free)

1. Go to <https://supabase.com/dashboard> and sign in (GitHub sign-in works).
2. Click **New project**. If asked, create an organization and pick the **Free** plan.
3. Fill in:
   - **Project name**: `eagle-store`
   - **Database password**: click **Generate a password** and save it in your password manager.
     The app does not use it, but you need it if you ever connect with `psql`.
   - **Region**: the one closest to you.
4. Click **Create new project** and wait a minute or two until it says the project is ready.

## 2. Create the tables

There are two ways. Option A needs no SQL Editor.

**Option A: from your terminal (recommended)**

1. In the dashboard click **Connect** (top of the page) and pick **Session pooler**.
   Copy the connection string (`postgresql://postgres.<ref>:[YOUR-PASSWORD]@...pooler.supabase.com:5432/postgres`).
   Use Session pooler rather than Direct connection: the direct one needs IPv6, which many home networks lack.
2. In `server/.env`, add `DATABASE_URL=` followed by that string, with `[YOUR-PASSWORD]` replaced by your database password
   (forgot it? **Project Settings > Database > Reset database password**).
3. In the `server` folder run:

   ```bash
   npm install
   npm run db:setup
   ```

   It runs [`supabase/schema.sql`](supabase/schema.sql) and ends with "Database is ready" when all six tables exist
   and the server has access. `npm run db:setup -- --check` only reports, without changing anything.
   Only this script uses `DATABASE_URL`; the API server never reads it.

**Option B: in the SQL Editor**

1. In the left sidebar, open **SQL Editor** and click **New query**.
2. Paste all of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
3. If the editor answers "Only singular query allowed", it is accepting one statement at a time: use Option A.

The schema turns on Row Level Security with no policies and grants table access
only to `service_role` (the role behind the secret key), so the public
publishable/anon key cannot read or write anything. Only the server can.
Running it again is safe.

**"permission denied for table ..."** means the tables exist but the server's key has no access
(Supabase stopped granting new tables to the API automatically in 2026). Either run `npm run db:setup`,
or paste the single statement in [`supabase/grant-server-access.sql`](supabase/grant-server-access.sql)
into the SQL Editor and click **Run**.

## 3. Get the two values the server needs

1. Open **Project Settings** (gear icon at the bottom of the sidebar).
2. **Project URL**: on the **Data API** page, copy the URL that looks like `https://abcdefghijklmnopqrst.supabase.co`.
   Not the `postgresql://...` connection string from the **Connect** dialog: that one holds your database
   password and is not what the server needs.
3. **Secret key**: open **API Keys**. Under **Secret keys**, copy the key that starts with `sb_secret_`
   (click **Create new API keys** first if you only see the legacy keys).
   - The legacy `service_role` key also works (put it in `SUPABASE_SECRET_KEY`), but Supabase is retiring legacy keys, so prefer `sb_secret_`.
   - Treat it like a password: it can read and write every table. Never put it in `client/`, in a `VITE_` variable, in chat, or in git.

## 4. Configure and run the server

```bash
cd server
cp .env.example .env
```

Fill in `server/.env`: paste `SUPABASE_URL` and `SUPABASE_SECRET_KEY`, generate the two JWT secrets
(`openssl rand -hex 32`, once for each), and add your Mailtrap sandbox SMTP details.

```bash
npm install
npm run seed     # adds the sample plants (safe to run again)
npm run dev      # starts the API on http://localhost:4100 and restarts on file changes
```

`npm start` runs it without the file watcher. On startup the server checks that it can reach
Supabase and that the tables exist, and stops with a clear message if not.

Quick check: <http://localhost:4100/api/v1/products> should list the plants.

## 5. Run the client

```bash
cd client
npm install
npm run dev
```

Set `VITE_API_URL=http://localhost:4100` in `client/.env` so the client calls the API on the right port.

## Admin accounts (who can change products)

Anyone can view products. Adding, editing and deleting products
(`POST /api/v1/products`, `PUT`/`PATCH`/`DELETE /api/v1/products/:id`) needs a logged-in
user whose `role` is `admin`. Not logged in gives 401, logged in but not admin gives 403.

To make your own account an admin:

1. Register and log in on the site with your account.
2. In Supabase open **SQL Editor > New query**, paste the line from
   [`supabase/make-admin.sql`](supabase/make-admin.sql) with your email in place of
   `you@example.com`, and click **Run**. It should say 1 row affected.
3. That's it: the server reads the role on every request, so no need to log in again.

If Supabase says the `role` column does not exist (only possible if your tables were made
before it was in the schema), run [`supabase/add-role-column.sql`](supabase/add-role-column.sql) first.
New sign-ups are always plain users; the role can only be changed in the database.

## Admin dashboard

Admins get a dashboard at **http://localhost:5173/admin** (also linked as **Admin dashboard**
in the account menu, the phone menu and the My Account side menu; only admins see the link).

- **Overview**: revenue (paid, shipped and delivered orders), number of orders, orders ready to ship,
  number of products, and the latest 5 orders.
- **Products**: every product with photo, category, price and stock. Search, filter by indoor/outdoor,
  edit, or delete (asks "Are you sure?" first). **Add product** opens a form with checks on every field
  (name 2-80 characters, price 0-100,000 with up to 2 decimals, whole-number stock, description up to 2,000).
- **Photos**: click or drag a photo onto the form. It uploads at once, shows a preview, and is saved in
  **Supabase Storage** (free plan: 1 GB). JPG, PNG or WebP only, up to 5 MB. Replacing or removing a photo,
  or deleting a product, also deletes the old file, so storage does not fill up with leftovers.
  The original 7 photos in `client/public/images` are never touched.
- **Orders**: every order, newest first, with tabs per status and a search. Change an order's status from the
  drop-down (cancelling asks first); the customer sees the new status in My Orders. Click the arrow on a row
  to see the items, shipping address and payment.

Anyone else who opens `/admin` sees "Admins only" (or the login page if not logged in), and the server
refuses every admin request from a non-admin anyway (401/403), so hiding the pages is not the only lock.

### Set it up (about 2 minutes)

1. Make your account an admin (see [Admin accounts](#admin-accounts-who-can-change-products) above) if you have not yet.
2. Restart the server (`Ctrl+C`, then `npm run dev` in `server/`). No new packages are needed.
3. Log in, open the account menu (person icon) and click **Admin dashboard**.
4. Go to **Products > Add product**, fill in a name and price, drag in a photo and click **Add product**.
   You should see "... was added to the shop", and the product appears in the Shop page.

The first photo upload creates a public storage bucket called `product-images` by itself.
In Supabase you can see it under **Storage**. If the upload instead says it "could not create the
product-images storage bucket", open **SQL Editor > New query**, paste the contents of
[`supabase/storage-bucket.sql`](supabase/storage-bucket.sql), click **Run** (it should say
"Success. No rows returned"), and try the upload again.

How it stays safe: the browser sends the photo to **our server**, which checks that you are an admin,
that the file really is a JPG/PNG/WebP (it reads the file's first bytes, not just its name) and that it
is at most 5 MB, then gives it a random name and stores it with the secret key from `server/.env`.
The secret key never reaches the browser. The bucket is public for *viewing* only, so the shop can show the photos.

### Admin API

| Method and path | What it does |
| --- | --- |
| `POST /api/v1/products/upload-image` | `multipart/form-data` with one file in `image`. Returns `{ url }`. Max 30 uploads per 15 minutes |
| `POST /api/v1/products` | Create. JSON: `name`, `price` (required), `description`, `category`, `stock`, `isFeatured`, `image` |
| `PUT /api/v1/products/:id` | Update the fields sent (the slug stays the same, so old links keep working) |
| `DELETE /api/v1/products/:id` | Delete (and its uploaded photo). Past orders keep their own copy of name and price |
| `GET /api/v1/orders/admin/all` | All orders (latest 200) with the customer's name and email |
| `PATCH /api/v1/orders/:id/status` | JSON `{ "status": "pending" \| "paid" \| "shipped" \| "delivered" \| "cancelled" }` |

## Login and security

- **Login lives in cookies only.** Logging in sets two `httpOnly` cookies (`accessToken`, short-lived,
  and `refreshToken`, 10 days). Page scripts can't read them and the server never puts the tokens in
  a response body, so nothing about the login is kept in `localStorage`. The client's `apiClient`
  sends the cookies with every request and, when the access token runs out, gets new cookies from
  `/api/v1/auth/refresh-token` and retries once. Logout always clears both cookies, even if the access
  token has already expired.
- **Allowed websites (CORS).** `CLIENT_URL` in `server/.env` can list several sites, separated by commas,
  for example `CLIENT_URL=http://localhost:5173,https://your-site.vercel.app`. Outside production,
  `http://localhost:5173` is always allowed. When you deploy the API, add your Vercel URL there.
- **Security headers.** `helmet` adds the standard protective headers to every response.
- **Rate limits** (per visitor IP; going over gives HTTP 429 with a message):

  | What | Limit |
  | --- | --- |
  | Whole API | 300 requests per 15 minutes |
  | Login | 10 **failed** attempts per 15 minutes (successful logins don't count) |
  | Register | 5 per hour |
  | Forgot password / resend verification email | 5 per hour |
  | Reset password, change password | 10 per 15 minutes |
  | Refresh session | 60 per 15 minutes |

  The limits are kept in the server's memory, so restarting the server resets them.
- **Behind a hosting proxy** (Render, Railway, Fly, etc.) the server trusts one proxy hop when
  `NODE_ENV=production`, so each visitor gets their own limit. Change it with `TRUST_PROXY` if needed.

## Checkout and payments (Stripe test mode, free)

Shoppers must be logged in to check out, so every order shows up under **My Orders**
(header account menu > My Orders, or `/orders`).

How an order works:

1. The checkout form sends only product ids and quantities. The server looks up the names and
   prices in the `products` table, saves the order as **pending**, and opens a payment.
2. **With Stripe keys:** the shopper is sent to Stripe's own checkout page (test mode, no real money).
   After paying, Stripe sends them back to `/order/success/<order id>`, the server checks the payment
   with Stripe, and the order becomes **paid**. The Stripe webhook does the same check on its own, so
   the order is marked paid even if the shopper closes the tab.
3. **Without Stripe keys:** a clearly labelled **demo payment** page is shown instead, so the site
   always works. Demo payment is switched off automatically once Stripe keys are set.
4. The cart is emptied only after the payment is confirmed. Cancelling on Stripe brings the shopper
   back to checkout with the cart intact; an unpaid order can be paid later from its order page.

Test card: **4242 4242 4242 4242**, any future date (e.g. 12/34), any CVC, any postcode.
Prices are in US dollars and shipping is free.

### Set up Stripe (about 10 minutes, free)

1. Create a free account at <https://dashboard.stripe.com/register>. You do **not** need to activate
   payments or add bank details: test mode/sandbox works straight away.
2. Make sure you are in **test mode / a sandbox** (the dashboard shows a "Test mode" or "Sandbox" banner).
3. Open **Developers > API keys** and copy the **Secret key**. It must start with `sk_test_`.
   Never use a key starting with `sk_live_` for this project.
4. In `server/.env` add `STRIPE_SECRET_KEY=` followed by that key. Never put it in `client/`, git or chat.
5. In the `server` folder run `npm install` (adds the `stripe` package), then `npm run dev`.
   The terminal should say `Payments: Stripe TEST mode`.

At this point checkout already works with Stripe: orders are confirmed when the shopper returns
to the site. The webhook below is optional but recommended.

### Webhook on your computer (optional, recommended)

1. Install the Stripe CLI: on a Mac, `brew install stripe/stripe-cli/stripe`
   (other systems: <https://docs.stripe.com/stripe-cli>).
2. Run `stripe login` and approve in the browser.
3. With the server running, open a third terminal and run:

   ```bash
   stripe listen --forward-to localhost:4100/api/v1/payments/webhook
   ```

4. It prints `Your webhook signing secret is whsec_...`. Put that in `server/.env` as
   `STRIPE_WEBHOOK_SECRET=whsec_...` and restart the server. Keep `stripe listen` running while testing.

### Webhook once the API is deployed

In the Stripe dashboard open **Developers > Webhooks > Add endpoint**, use
`https://<your-api>/api/v1/payments/webhook`, choose the events
`checkout.session.completed` and `checkout.session.async_payment_succeeded`, then copy that
endpoint's signing secret into `STRIPE_WEBHOOK_SECRET` on the host. Also set `CLIENT_URL` so its
**first** address is your live site: Stripe sends shoppers back there after paying.

### Orders API

All need login. Admin routes need `role = 'admin'` (see "Admin accounts").

| Route | What it does |
| --- | --- |
| `POST /api/v1/orders` | Create an order `{ items: [{ productId, quantity }], customer: { name, email, phone, address } }` and start payment |
| `GET /api/v1/orders` | My orders, newest first |
| `GET /api/v1/orders/:id` | One order (own order, or any order for an admin) |
| `POST /api/v1/orders/:id/pay` | Pay again for a pending order |
| `POST /api/v1/orders/:id/confirm-payment` | Check the payment with Stripe after returning from it |
| `POST /api/v1/orders/:id/demo-pay` | Demo payment (only when Stripe keys are not set) |
| `GET /api/v1/orders/admin/all?status=paid` | Admin: all orders, with customer name and email |
| `PATCH /api/v1/orders/:id/status` | Admin: `{ status }` = pending, paid, shipped, delivered or cancelled |
| `GET /api/v1/payments/config` | Public: `stripe` or `demo` mode |
| `POST /api/v1/payments/webhook` | Called by Stripe only (checked with the signing secret) |

Placing orders and starting payments is limited to 20 per 15 minutes per visitor.
If your tables were created before checkout existed, run
[`supabase/add-order-payment-columns.sql`](supabase/add-order-payment-columns.sql) once in the SQL Editor.

## Shop: filters, product pages, reviews, wishlist and stock

What shoppers get:

- **Filters and sorting on `/shop`**: category (indoor / outdoor), price range (under $80, $80 to $100,
  over $100) and sort (featured, newest, price low to high, price high to low, name, top rated).
  They work together with the search box and live in the address bar, for example
  `/shop?category=indoor&price=80-100&sort=price-asc&search=fern`, so a filtered view can be bookmarked or shared.
- **Product pages** at `/product/<slug>`: large photo, price, stock label, rating summary, quantity picker
  (it never goes above the stock), add to cart, save to wishlist, and the reviews.
- **Reviews and ratings**: logged-in shoppers can post one review per plant (1 to 5 stars and a short text),
  then edit or delete it. Admins can delete any review. Reviews from shoppers who have a paid order with
  that plant get a "Verified buyer" badge. Every product card shows the average rating.
- **Wishlist**: a heart on every card and product page, a heart with a count in the header, and a
  `/wishlist` page. Logged-out visitors' hearts are saved in the browser; after logging in they are moved
  to the account (Supabase), so the list follows the shopper to any device.
- **Stock labels**: "Only 3 left" (5 or fewer) and "Out of stock". They only show for products where the
  admin switched on **Track stock** (Admin dashboard > Products > Edit). With tracking on, the add-to-cart
  buttons and checkout refuse more than the stock, and stock goes down when an order is paid.
  With tracking off (the default) a product is always available and shows no label, so a stock of 0 that
  was simply never filled in never shows "Out of stock".

### Set it up (about 3 minutes)

1. Supabase dashboard > **SQL Editor** > **New query**. Paste all of
   [`supabase/shop-features.sql`](supabase/shop-features.sql) and click **Run**. You should see "Success. No rows returned".
   (Or, from the `server` folder, `npm run db:setup`: it now creates these tables too.)
2. Optional, for the demo: a new query with [`supabase/demo-stock.sql`](supabase/demo-stock.sql), **Run**.
   It gives the 7 original plants realistic stock (one of them sold out, two running low) so the labels show.
3. Restart the server (`npm run dev` in `server`). No new npm packages are needed.

Until step 1 is done the shop still works; reviews and the account wishlist answer with a message
that says to run the SQL file.

### Shop API

| Route | Who | What |
| --- | --- | --- |
| `GET /api/v1/products?search=&category=&minPrice=&maxPrice=&sort=` | Public | Filtered, sorted list; each product has `rating: { average, count }` and `trackStock` |
| `GET /api/v1/reviews?productId=&page=` | Public | 10 newest reviews per page, plus `summary: { average, count, breakdown }` |
| `GET /api/v1/reviews/mine?productId=` | Logged in | Your own review of that product, or `null` |
| `POST /api/v1/reviews` | Logged in | `{ productId, rating, body }`; one per product (409 if you already have one) |
| `PATCH /api/v1/reviews/:id` | Author | `{ rating?, body? }` |
| `DELETE /api/v1/reviews/:id` | Author or admin | |
| `GET /api/v1/wishlist` | Logged in | `{ productIds }`, newest first |
| `POST /api/v1/wishlist` | Logged in | `{ productId }` |
| `POST /api/v1/wishlist/merge` | Logged in | `{ productIds }`: moves a guest wishlist into the account |
| `DELETE /api/v1/wishlist/:productId` | Logged in | |

Reviewer names are shown as first name and last initial ("Maria L."); user ids never leave the server.
Review changes are limited to 20 per 15 minutes per visitor and wishlist changes to 120.

## Staying inside the free plan

- **Limits that matter here**: 500 MB database, 2 active projects per account, no automatic backups.
  This app's data is tiny, so it will not come close to the size limit.
- **Pausing**: Supabase pauses free projects after about **7 days of low activity**, and emails you
  before it does. A paused project makes the API fail on startup with "Supabase check failed".
  - To bring it back: open the dashboard, click the project, click **Restore project**, and wait a few minutes. Your data is kept.
  - To avoid the pause, make sure the database gets a real request at least every few days, for example
    a free scheduled job (a GitHub Actions cron, or cron-job.org) that calls
    `GET https://<your-deployed-api>/api/v1/products` every 3 days. That endpoint reads the database, so it counts as activity.
    The healthcheck endpoint does not touch the database, so it would not help.
- **Photo storage**: 1 GB on the free plan. At up to 5 MB a photo that is at least 200 photos, and
  old photos are deleted when replaced, so a demo store stays far below it.
- **Backups**: free projects have none. For a portfolio project that is fine; `npm run seed` rebuilds the product catalogue.

## Database tables

| Table | Purpose |
| --- | --- |
| `users` | Accounts: email and phone are unique, bcrypt password hash, refresh token, email-verification and reset-password tokens (stored hashed) |
| `products` | Catalogue: unique `slug`, `price` as `numeric(10,2)`, `category` is `indoor` or `outdoor`, `stock` and `track_stock` (labels and limits only when tracking is on) |
| `orders`, `order_items` | Orders from checkout: status, totals (worked out on the server), shipping details, payment info, and a snapshot of each item's name and price |
| `reviews` | One review per shopper per product: 1 to 5 stars, text, "verified buyer" flag |
| `wishlist_items` | Saved products per shopper (one row per product) |

The API still returns the same JSON shape as before (camelCase fields plus `_id`), so the client did not need changes.
