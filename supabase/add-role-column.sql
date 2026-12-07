-- Adds the "role" column to users, if your table does not have it yet.
-- schema.sql already creates it, so this usually does nothing. Safe to run again.
-- Supabase dashboard > SQL Editor > New query > paste > Run.
alter table public.users add column if not exists role text not null default 'user' check (role in ('user', 'admin', 'demo_admin'));
