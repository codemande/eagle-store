-- Migration: inbox for contact form messages (also in schema.sql). Safe to run more than once.
-- Adds read/archived state and the sender's account to contact_messages, and a
-- contact_replies table for replies between the store and the shopper.

create table if not exists public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 2 and 100),
  email      text not null check (char_length(email) between 3 and 254),
  phone      text check (phone is null or char_length(phone) <= 30),
  message    text not null check (char_length(message) between 10 and 2000),
  created_at timestamptz not null default now()
);

alter table public.contact_messages add column if not exists read_at     timestamptz;
alter table public.contact_messages add column if not exists archived_at timestamptz;
-- Set when the sender was logged in, so the conversation shows in their Inbox.
alter table public.contact_messages add column if not exists user_id uuid references public.users (id) on delete set null;

create table if not exists public.contact_replies (
  id          uuid primary key default gen_random_uuid(),
  message_id  uuid not null references public.contact_messages (id) on delete cascade,
  author_role text not null check (author_role in ('admin', 'customer')),
  author_id   uuid references public.users (id) on delete set null,
  body        text not null check (char_length(body) between 1 and 2000),
  created_at  timestamptz not null default now(),
  -- When the other side read it.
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

alter table public.contact_messages enable row level security;
alter table public.contact_replies  enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.contact_messages to service_role;
grant select, insert, update, delete on table public.contact_replies  to service_role;

-- Refresh the API's column list so the new columns work right away.
notify pgrst, 'reload schema';
