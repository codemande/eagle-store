-- Support chat widget (2026-12-07).
-- Lets a chat conversation start with a short message such as "Hi".
-- The contact form itself still asks for 10+ characters (checked by the server).
-- Safe to run more than once. Run supabase/contact-inbox.sql first.

alter table public.contact_messages
  drop constraint if exists contact_messages_message_check;
alter table public.contact_messages
  add constraint contact_messages_message_check
  check (char_length(message) between 1 and 2000);
