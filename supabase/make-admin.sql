-- Promote an existing account to admin. Replace the email, then run.
-- Use 'user' instead of 'admin' to revoke.
update public.users set role = 'admin' where email = lower('you@example.com');
