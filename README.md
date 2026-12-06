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

   It runs [`supabase/schema.sql`](supabase/schema.sql) and ends with "Database is ready" when all four tables exist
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
- **Backups**: free projects have none. For a portfolio project that is fine; `npm run seed` rebuilds the product catalogue.

## Database tables

| Table | Purpose |
| --- | --- |
| `users` | Accounts: email and phone are unique, bcrypt password hash, refresh token, email-verification and reset-password tokens (stored hashed) |
| `products` | Catalogue: unique `slug`, `price` as `numeric(10,2)`, `category` is `indoor` or `outdoor` |
| `orders`, `order_items` | Ready for a future checkout endpoint; the API does not use them yet |

The API still returns the same JSON shape as before (camelCase fields plus `_id`), so the client did not need changes.
