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

1. In the left sidebar, open **SQL Editor**.
2. Click **New query** (or the **+** button).
3. Open [`supabase/schema.sql`](supabase/schema.sql) from this repo, copy all of it, paste it into the editor.
4. Click **Run**. You should see "Success. No rows returned".
5. Open **Table Editor** in the sidebar: you should see `users`, `products`, `orders` and `order_items`.

The schema turns on Row Level Security with no policies, so the public
publishable/anon key cannot read or write anything. Only the server, using the
secret key, can. Running the file again is safe.

## 3. Get the two values the server needs

1. Open **Project Settings** (gear icon at the bottom of the sidebar).
2. **Project URL**: on the **Data API** page (or the project's **Connect** dialog), copy the URL that looks like `https://xxxx.supabase.co`.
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
