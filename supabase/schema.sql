-- Eagle Store schema for Supabase (Postgres).
-- Run this once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It is safe to run again: every statement uses IF NOT EXISTS.
--
-- The file uses only plain CREATE TABLE, CREATE INDEX, ALTER TABLE and GRANT
-- statements, with no functions or triggers, so the SQL editor's parser
-- accepts it. The server sets updated_at itself on every update.
--
-- Access model: the Express server talks to Supabase with the secret
-- (service_role) key, which bypasses Row Level Security. RLS is switched on
-- for every table with NO policies, so the public anon/publishable key can
-- read or write nothing. Never put the secret key in the client.

-- ---------------------------------------------------------------- users
create table if not exists public.users (
  id                        uuid primary key default gen_random_uuid(),
  email                     text not null,
  fullname                  text not null,
  phone                     text not null,
  password_hash             text not null,
  role                      text not null default 'user'
                              -- demo_admin = shared read-only demo (demo-admin.sql)
                              check (role in ('user', 'admin', 'demo_admin')),
  is_email_verified         boolean not null default false,
  refresh_token             text,
  forgot_password_token     text,
  forgot_password_expiry    timestamptz,
  email_verification_token  text,
  email_verification_expiry timestamptz,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  constraint users_email_lowercase check (email = lower(email))
);

create unique index if not exists users_email_key on public.users (email);
create unique index if not exists users_phone_key on public.users (phone);
create index if not exists users_forgot_password_token_idx
  on public.users (forgot_password_token) where forgot_password_token is not null;
create index if not exists users_email_verification_token_idx
  on public.users (email_verification_token) where email_verification_token is not null;

-- ------------------------------------------------------------- products
create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null,
  description text not null default '',
  price       numeric(10, 2) not null check (price >= 0),
  image       text not null default '',
  category    text not null default 'indoor'
                check (category in ('indoor', 'outdoor')),
  stock       integer not null default 0 check (stock >= 0),
  is_featured boolean not null default false,
  -- stock is only shown and enforced when this is true (see shop-features.sql)
  track_stock boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint products_slug_lowercase check (slug = lower(slug))
);

create unique index if not exists products_slug_key on public.products (slug);
-- Tables made before the shop features existed: add the stock switch.
alter table public.products
  add column if not exists track_stock boolean not null default false;

create index if not exists products_category_idx on public.products (category);
create index if not exists products_featured_idx
  on public.products (created_at desc) where is_featured;

-- --------------------------------------------------------------- orders
-- Written by the orders API (server/src/models/order.models.js). Prices are
-- computed on the server from the products table, never taken from the browser.
-- Tables made before checkout existed: run add-order-payment-columns.sql once.
create table if not exists public.orders (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.users (id) on delete restrict,
  status           text not null default 'pending'
                     check (status in ('pending', 'paid', 'shipped', 'delivered', 'cancelled')),
  subtotal         numeric(10, 2) not null default 0 check (subtotal >= 0),
  shipping_fee     numeric(10, 2) not null default 0 check (shipping_fee >= 0),
  total            numeric(10, 2) not null default 0 check (total >= 0),
  shipping_address jsonb,
  currency         text not null default 'usd',
  -- 'stripe' (Stripe Checkout, test mode) or 'demo' (no Stripe keys set)
  payment_provider text check (payment_provider in ('stripe', 'demo')),
  -- Stripe Checkout Session id (cs_test_...) for Stripe payments
  payment_reference text,
  paid_at          timestamptz,
  -- When the order confirmation email went out (Brevo). Stops double sends.
  confirmation_sent_at timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- Tables created by an older version of this file: add the payment columns.
alter table public.orders
  add column if not exists currency text not null default 'usd',
  add column if not exists payment_provider text check (payment_provider in ('stripe', 'demo')),
  add column if not exists payment_reference text,
  add column if not exists paid_at timestamptz,
  add column if not exists confirmation_sent_at timestamptz;

create index if not exists orders_user_id_created_at_idx
  on public.orders (user_id, created_at desc);
create index if not exists orders_status_idx on public.orders (status);

create table if not exists public.order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders (id) on delete cascade,
  -- set null so deleting a product never rewrites order history;
  -- product_name and unit_price are a snapshot taken at purchase time.
  product_id   uuid references public.products (id) on delete set null,
  product_name text not null,
  unit_price   numeric(10, 2) not null check (unit_price >= 0),
  quantity     integer not null check (quantity > 0),
  created_at   timestamptz not null default now()
);

create index if not exists order_items_order_id_idx on public.order_items (order_id);
create index if not exists order_items_product_id_idx on public.order_items (product_id);

-- -------------------------------------------------------------- reviews
-- One review per shopper per product. Also in shop-features.sql.
create table if not exists public.reviews (
  id                uuid primary key default gen_random_uuid(),
  product_id        uuid not null references public.products (id) on delete cascade,
  user_id           uuid not null references public.users (id) on delete cascade,
  rating            smallint not null check (rating between 1 and 5),
  body              text not null check (char_length(body) between 3 and 1000),
  verified_purchase boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create unique index if not exists reviews_product_user_key
  on public.reviews (product_id, user_id);
create index if not exists reviews_product_created_idx
  on public.reviews (product_id, created_at desc);
create index if not exists reviews_user_id_idx on public.reviews (user_id);

-- ------------------------------------------------------------- wishlist
create table if not exists public.wishlist_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now()
);

create unique index if not exists wishlist_items_user_product_key
  on public.wishlist_items (user_id, product_id);
create index if not exists wishlist_items_product_id_idx
  on public.wishlist_items (product_id);

-- ----------------------------------------------------- contact messages
-- Sent through the contact form. Also in contact-messages.sql.
create table if not exists public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 2 and 100),
  email      text not null check (char_length(email) between 3 and 254),
  phone      text check (phone is null or char_length(phone) <= 30),
  message    text not null check (char_length(message) between 10 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists contact_messages_created_at_idx
  on public.contact_messages (created_at desc);

-- ------------------------------------------------------------------ RLS
alter table public.users       enable row level security;
alter table public.products    enable row level security;
alter table public.orders      enable row level security;
alter table public.order_items enable row level security;
alter table public.reviews     enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.contact_messages enable row level security;

-- --------------------------------------------------------------- grants
-- Since 2026, Supabase no longer grants new tables to the API roles
-- automatically, so the server's secret key (service_role) would get
-- "permission denied". Grant it access here. anon and authenticated get
-- nothing, so the public key still cannot touch these tables.
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.users       to service_role;
grant select, insert, update, delete on table public.products    to service_role;
grant select, insert, update, delete on table public.orders      to service_role;
grant select, insert, update, delete on table public.order_items to service_role;
grant select, insert, update, delete on table public.reviews     to service_role;
grant select, insert, update, delete on table public.wishlist_items to service_role;
grant select, insert, update, delete on table public.contact_messages to service_role;
