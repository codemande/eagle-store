-- Migration: send-once guard for order confirmation emails. Idempotent.
alter table public.orders add column if not exists confirmation_sent_at timestamptz;
