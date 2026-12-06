-- Creates the "product-images" storage bucket for product photos.
-- OPTIONAL: the server creates this bucket by itself the first time an admin
-- uploads a photo. Run this only if the upload says it could not create it.
--
-- Supabase dashboard > SQL Editor > New query > paste > Run.
-- It should say "Success. No rows returned". Safe to run again.
--
-- Public = anyone can VIEW the photos (the shop shows them with <img>).
-- Nobody can upload or delete with the public key: only the Express server
-- can, with the secret key in server/.env. Limits: 5 MB, JPG/PNG/WebP only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
