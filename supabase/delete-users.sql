-- Migration: lets an admin delete a customer account from Admin > Users.
-- Orders are the store's sales records, so they are kept: deleting a customer
-- now sets orders.user_id to null instead of being blocked. Each order keeps
-- its own copy of the name, email and address (shipping_address).
-- Reviews and wishlist items are removed with the account (already ON DELETE CASCADE),
-- and contact messages stay in the inbox (already ON DELETE SET NULL).
-- Safe to run more than once.

alter table public.orders alter column user_id drop not null;

do $$
declare
  fk text;
begin
  for fk in
    select con.conname
    from pg_constraint con
    join pg_attribute att
      on att.attrelid = con.conrelid and att.attnum = any (con.conkey)
    where con.conrelid = 'public.orders'::regclass
      and con.contype = 'f'
      and att.attname = 'user_id'
  loop
    execute format('alter table public.orders drop constraint %I', fk);
  end loop;
end $$;

alter table public.orders
  add constraint orders_user_id_fkey
  foreign key (user_id) references public.users (id) on delete set null;

-- Verify: should show "SET NULL" and "YES"
select rc.delete_rule, c.is_nullable
from information_schema.referential_constraints rc
join information_schema.columns c
  on c.table_schema = 'public' and c.table_name = 'orders' and c.column_name = 'user_id'
where rc.constraint_name = 'orders_user_id_fkey';
