-- Migration for databases created before users.role existed. Idempotent.
alter table public.users add column if not exists role text not null default 'user' check (role in ('user', 'admin', 'demo_admin'));
