-- Eagle Store schema for Supabase (Postgres).
-- Run this once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It is safe to run again: every statement uses IF NOT EXISTS / OR REPLACE.
--
-- Access model: the Express server talks to Supabase with the secret
-- (service_role) key, which bypasses Row Level Security. RLS is switched on
-- for every table with NO policies, so the public anon/publishable key can
-- read or write nothing. Never put the secret key in the client.

-- Keeps updated_at current on every UPDATE.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------- users
create table if not exists public.users (
  id                        uuid primary key default gen_random_uuid(),
  email                     text not null,
  fullname                  text not null,
  phone                     text not null,
  password_hash             text not null,
  role                      text not null default 'user'
                              check (role in ('user', 'admin')),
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

drop trigger if exists users_set_updated_at on public.users;
create trigger users_set_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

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
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint products_slug_lowercase check (slug = lower(slug))
);

create unique index if not exists products_slug_key on public.products (slug);
create index if not exists products_category_idx on public.products (category);
create index if not exists products_featured_idx
  on public.products (created_at desc) where is_featured;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- --------------------------------------------------------------- orders
-- Not used by the API yet (checkout is client-side only today). The tables
-- are here so an orders endpoint can be added without another migration.
create table if not exists public.orders (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.users (id) on delete restrict,
  status           text not null default 'pending'
                     check (status in ('pending', 'paid', 'shipped', 'delivered', 'cancelled')),
  subtotal         numeric(10, 2) not null default 0 check (subtotal >= 0),
  shipping_fee     numeric(10, 2) not null default 0 check (shipping_fee >= 0),
  total            numeric(10, 2) not null default 0 check (total >= 0),
  shipping_address jsonb,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists orders_user_id_created_at_idx
  on public.orders (user_id, created_at desc);
create index if not exists orders_status_idx on public.orders (status);

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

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

-- ------------------------------------------------------------------ RLS
alter table public.users       enable row level security;
alter table public.products    enable row level security;
alter table public.orders      enable row level security;
alter table public.order_items enable row level security;
