-- Makes one account an admin, so it can add, edit and delete products.
-- 1. Register and log in on the site with the account first.
-- 2. Replace you@example.com with that account's email (lowercase).
-- 3. Supabase dashboard > SQL Editor > New query > paste > Run.
--    It should say "Success. 1 row affected" (0 rows = email not found).
-- To remove admin again, run the same line with 'user' instead of 'admin'.
update public.users set role = 'admin' where email = lower('you@example.com');
