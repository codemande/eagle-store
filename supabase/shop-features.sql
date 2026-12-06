-- Eagle Store: shop features (reviews, wishlist, stock tracking).
-- Run this once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It is safe to run again: every statement uses IF NOT EXISTS.
-- (npm run db:setup does the same: schema.sql includes these tables too.)
--
-- Like schema.sql, it uses only plain CREATE TABLE, CREATE INDEX, ALTER TABLE,
-- GRANT and UPDATE statements (no functions or triggers).

-- ------------------------------------------------------- stock tracking
-- Stock is only shown and enforced for products where track_stock is true.
-- Products start with it off, so the shop never says "Out of stock" for a
-- plant whose stock was simply never filled in. Admins switch it on per
-- product in Admin dashboard > Products > Edit ("Track stock").
alter table public.products
  add column if not exists track_stock boolean not null default false;

-- -------------------------------------------------------------- reviews
-- One review per shopper per product (they can edit or delete it).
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

-- ------------------------------------------------------------ RLS + grants
-- Same access model as schema.sql: only the server's secret key can use them.
alter table public.reviews        enable row level security;
alter table public.wishlist_items enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.reviews        to service_role;
grant select, insert, update, delete on table public.wishlist_items to service_role;

-- Optional next step: supabase/demo-stock.sql gives the 7 original plants
-- realistic stock so the shop shows its stock labels.
