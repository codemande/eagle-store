-- Migration: saved shipping address on users, and status dates on orders
-- for the order tracker. Safe to run more than once.

alter table public.users
  add column if not exists shipping_address text;

alter table public.orders
  add column if not exists shipped_at   timestamptz,
  add column if not exists delivered_at timestamptz,
  add column if not exists cancelled_at timestamptz;

-- Best guess for orders that changed status before these columns existed:
-- updated_at is when the status last changed.
update public.orders set shipped_at = updated_at
  where status = 'shipped' and shipped_at is null;
update public.orders set delivered_at = updated_at
  where status = 'delivered' and delivered_at is null;
update public.orders set cancelled_at = updated_at
  where status = 'cancelled' and cancelled_at is null;
