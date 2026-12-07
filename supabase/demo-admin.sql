-- "Try the admin demo": creates the shared READ-ONLY demo admin account.
-- Supabase dashboard > SQL Editor > New query > paste > Run. Safe to run again.
--
-- What it does:
--   1. Lets users.role be 'demo_admin' as well as 'user' and 'admin'.
--   2. Creates demo-admin@eaglestore.example with role 'demo_admin'.
--      Its password hash belongs to a random secret that was thrown away, so
--      nobody can log in to it with a password. Visitors get in only through
--      the "Try the admin demo" button, and only while the server has
--      ENABLE_DEMO_ADMIN=true.
--   3. The server refuses every change this account tries (products, photos,
--      orders, reviews, emails) and masks customer details it can see.
--
-- If you set DEMO_ADMIN_EMAIL on the server to another address, change the
-- email below to match (lowercase). Leaving both as they are is simplest.

alter table public.users drop constraint if exists users_role_check;
alter table public.users
  add constraint users_role_check check (role in ('user', 'admin', 'demo_admin'));

insert into public.users (email, fullname, phone, password_hash, role, is_email_verified)
values (
  'demo-admin@eaglestore.example',
  'Demo Admin',
  '+1 555 0199 000',
  '$2b$10$gao8pGjQNDWL1CDgbAyG6OdKQe8IjzZ6kqneykMF/eaXpLEEnpZvu',
  'demo_admin',
  true
)
on conflict (email) do update
  set role = 'demo_admin',
      password_hash = excluded.password_hash,
      refresh_token = null,
      forgot_password_token = null,
      forgot_password_expiry = null;

-- Check: should show one row with role demo_admin.
select email, fullname, role from public.users where role = 'demo_admin';

-- To remove the demo account later (also set ENABLE_DEMO_ADMIN=false):
--   delete from public.users where email = 'demo-admin@eaglestore.example';
