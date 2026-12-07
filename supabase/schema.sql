-- Eagle Store schema (Supabase/Postgres). Idempotent.
-- No functions or triggers: the server maintains updated_at.
-- RLS is enabled with no policies; only the server's secret key has access.

-- Users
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
  -- Default shipping address from the profile page (prefills checkout)
  shipping_address          text,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  constraint users_email_lowercase check (email = lower(email))
);

-- Migration for older databases (profile-and-tracking.sql)
alter table public.users
  add column if not exists shipping_address text;

create unique index if not exists users_email_key on public.users (email);
create unique index if not exists users_phone_key on public.users (phone);
create index if not exists users_forgot_password_token_idx
  on public.users (forgot_password_token) where forgot_password_token is not null;
create index if not exists users_email_verification_token_idx
  on public.users (email_verification_token) where email_verification_token is not null;

-- Products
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
-- Migration for older databases
alter table public.products
  add column if not exists track_stock boolean not null default false;

create index if not exists products_category_idx on public.products (category);
create index if not exists products_featured_idx
  on public.products (created_at desc) where is_featured;

-- Orders

create table if not exists public.orders (
  id               uuid primary key default gen_random_uuid(),
  -- null once the customer's account is deleted (the order is kept)
  user_id          uuid references public.users (id) on delete set null,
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
  -- Order tracker dates, set when an admin changes the status
  shipped_at       timestamptz,
  delivered_at     timestamptz,
  cancelled_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- Migration for older databases
alter table public.orders
  add column if not exists currency text not null default 'usd',
  add column if not exists payment_provider text check (payment_provider in ('stripe', 'demo')),
  add column if not exists payment_reference text,
  add column if not exists paid_at timestamptz,
  add column if not exists confirmation_sent_at timestamptz,
  add column if not exists shipped_at timestamptz,
  add column if not exists delivered_at timestamptz,
  add column if not exists cancelled_at timestamptz;

-- Older databases: keep orders when an account is deleted (delete-users.sql)
alter table public.orders alter column user_id drop not null;
alter table public.orders drop constraint if exists orders_user_id_fkey;
alter table public.orders
  add constraint orders_user_id_fkey
  foreign key (user_id) references public.users (id) on delete set null;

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

-- Reviews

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

-- Wishlist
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

-- Contact messages

create table if not exists public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 2 and 100),
  email      text not null check (char_length(email) between 3 and 254),
  phone      text check (phone is null or char_length(phone) <= 30),
  message    text not null check (char_length(message) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at     timestamptz,
  archived_at timestamptz,
  user_id     uuid references public.users (id) on delete set null
);

-- Inbox state, for tables created before it existed.
alter table public.contact_messages add column if not exists read_at     timestamptz;
alter table public.contact_messages add column if not exists archived_at timestamptz;
alter table public.contact_messages add column if not exists user_id uuid references public.users (id) on delete set null;

-- Chat messages can be short (the contact form still asks for 10+ characters).
alter table public.contact_messages drop constraint if exists contact_messages_message_check;
alter table public.contact_messages add constraint contact_messages_message_check
  check (char_length(message) between 1 and 2000);

-- Replies between the store and the shopper. read_at: when the other side read it.
create table if not exists public.contact_replies (
  id          uuid primary key default gen_random_uuid(),
  message_id  uuid not null references public.contact_messages (id) on delete cascade,
  author_role text not null check (author_role in ('admin', 'customer')),
  author_id   uuid references public.users (id) on delete set null,
  body        text not null check (char_length(body) between 1 and 2000),
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);

create index if not exists contact_messages_created_at_idx
  on public.contact_messages (created_at desc);
create index if not exists contact_messages_inbox_idx
  on public.contact_messages (archived_at, read_at, created_at desc);
create index if not exists contact_messages_user_idx
  on public.contact_messages (user_id, created_at desc);
create index if not exists contact_replies_message_idx
  on public.contact_replies (message_id, created_at);

-- Row Level Security
alter table public.users       enable row level security;
alter table public.products    enable row level security;
alter table public.orders      enable row level security;
alter table public.order_items enable row level security;
alter table public.reviews     enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.contact_messages enable row level security;
alter table public.contact_replies  enable row level security;

-- Grants
-- New Supabase projects no longer auto-grant tables to API roles, so grant
-- service_role explicitly. anon and authenticated get nothing.
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.users       to service_role;
grant select, insert, update, delete on table public.products    to service_role;
grant select, insert, update, delete on table public.orders      to service_role;
grant select, insert, update, delete on table public.order_items to service_role;
grant select, insert, update, delete on table public.reviews     to service_role;
grant select, insert, update, delete on table public.wishlist_items to service_role;
grant select, insert, update, delete on table public.contact_messages to service_role;
grant select, insert, update, delete on table public.contact_replies  to service_role;
