-- Eagle Store: contact form messages.
-- Run this once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It is safe to run again: every statement uses IF NOT EXISTS.
-- (schema.sql and npm run db:setup include this table too.)
--
-- Same access model as the other tables: Row Level Security is on with NO
-- policies, so the public key can read or write nothing. Only the server's
-- secret key (service_role) can, through POST /api/v1/contact.
-- Read the messages in Table Editor > contact_messages (they are also emailed
-- to CONTACT_TO_EMAIL when Brevo is set up).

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

alter table public.contact_messages enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.contact_messages to service_role;
