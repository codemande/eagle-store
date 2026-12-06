-- Adds the payment columns that checkout needs to the orders table.
-- Run this ONCE if your tables were created before checkout existed
-- (a fresh schema.sql already has them). Safe to run again.
-- Supabase dashboard > SQL Editor > New query > paste the line below > Run.
-- It should say "Success. No rows returned".
alter table public.orders add column if not exists currency text not null default 'usd', add column if not exists payment_provider text check (payment_provider in ('stripe', 'demo')), add column if not exists payment_reference text, add column if not exists paid_at timestamptz;