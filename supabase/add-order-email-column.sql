-- Adds the column that makes sure each order confirmation email is sent only once.
-- Run this ONCE if your tables were created before order emails existed
-- (a fresh schema.sql already has it). Safe to run again.
-- Supabase dashboard > SQL Editor > New query > paste the line below > Run.
-- It should say "Success. No rows returned".
alter table public.orders add column if not exists confirmation_sent_at timestamptz;
