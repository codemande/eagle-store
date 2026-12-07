-- Migration: reviews, wishlist and stock tracking (also in schema.sql). Idempotent.

-- Stock tracking (off by default, enabled per product in the admin)
alter table public.products
  add column if not exists track_stock boolean not null default false;

-- Reviews (one per user per product)
create table if not exists public.reviews (
  id                uuid primary key default gen_random_uuid(),
  product_id        uuid not null references public.products (id) on delete cascade,
  user_id           uuid not null references public.users (id) on delete cascade,
  rating            smallint not null check (rating between 1 and 5),
  body              text not null check (char_length(body) between 3 and 1000),
  -- true when the reviewer has a paid order with this product in it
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

-- RLS and grants (server key only)
alter table public.reviews        enable row level security;
alter table public.wishlist_items enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.reviews        to service_role;
grant select, insert, update, delete on table public.wishlist_items to service_role;


