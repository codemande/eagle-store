-- Creates the read-only demo admin used by "Try the admin demo". Idempotent.
-- The password hash is for a discarded random secret, so password login is impossible.
-- Keep the email in sync with DEMO_ADMIN_EMAIL if you change it.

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

-- Verify
select email, fullname, role from public.users where role = 'demo_admin';

-- To remove (and set ENABLE_DEMO_ADMIN=false):
--   delete from public.users where email = 'demo-admin@eaglestore.example';
