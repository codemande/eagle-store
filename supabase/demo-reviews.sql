-- Optional: sample reviews for the 7 original plants, so product pages and
-- the "Top rated" sort have something to show. Run AFTER shop-features.sql.
-- Supabase dashboard: SQL Editor > New query > paste > Run.
--
-- What it does
--   1. Adds 8 demo reviewer accounts (emails end in @reviews.eaglestore.example,
--      a reserved domain, so no email ever reaches a real person). Their
--      password is a hash of a random secret nobody knows, so nobody can log
--      in as them.
--   2. Adds 22 reviews (2 to 4 per plant, mostly 4 and 5 stars, a few 3s).
--      They show as "First L." like any other review. verified_purchase stays
--      false because these reviewers never placed an order.
--
-- Safe to run again: existing demo accounts are left alone and each review is
-- updated in place (one review per reviewer per plant), so nothing doubles.
-- A plant that was renamed or deleted (different slug) is simply skipped.
--
-- To remove everything this file added, run the two lines at the bottom.

-- ------------------------------------------------------ demo reviewers
insert into public.users (email, fullname, phone, password_hash, role, is_email_verified)
values
  ('amara.okafor@reviews.eaglestore.example',  'Amara Okafor',   '+1 555 0101 001', '$2b$10$SFDcBrdsu47bq9.AWAkXHOj8ku398BKeqTR1bHK5o0GQHPOunibb.', 'user', true),
  ('liam.becker@reviews.eaglestore.example',   'Liam Becker',    '+1 555 0101 002', '$2b$10$SFDcBrdsu47bq9.AWAkXHOj8ku398BKeqTR1bHK5o0GQHPOunibb.', 'user', true),
  ('priya.shah@reviews.eaglestore.example',    'Priya Shah',     '+1 555 0101 003', '$2b$10$SFDcBrdsu47bq9.AWAkXHOj8ku398BKeqTR1bHK5o0GQHPOunibb.', 'user', true),
  ('noah.mensah@reviews.eaglestore.example',   'Noah Mensah',    '+1 555 0101 004', '$2b$10$SFDcBrdsu47bq9.AWAkXHOj8ku398BKeqTR1bHK5o0GQHPOunibb.', 'user', true),
  ('elena.rossi@reviews.eaglestore.example',   'Elena Rossi',    '+1 555 0101 005', '$2b$10$SFDcBrdsu47bq9.AWAkXHOj8ku398BKeqTR1bHK5o0GQHPOunibb.', 'user', true),
  ('james.carter@reviews.eaglestore.example',  'James Carter',   '+1 555 0101 006', '$2b$10$SFDcBrdsu47bq9.AWAkXHOj8ku398BKeqTR1bHK5o0GQHPOunibb.', 'user', true),
  ('chioma.eze@reviews.eaglestore.example',    'Chioma Eze',     '+1 555 0101 007', '$2b$10$SFDcBrdsu47bq9.AWAkXHOj8ku398BKeqTR1bHK5o0GQHPOunibb.', 'user', true),
  ('hannah.lee@reviews.eaglestore.example',    'Hannah Lee',     '+1 555 0101 008', '$2b$10$SFDcBrdsu47bq9.AWAkXHOj8ku398BKeqTR1bHK5o0GQHPOunibb.', 'user', true)
on conflict do nothing;

-- ------------------------------------------------------------ reviews
-- (product slug, reviewer email, stars, text, days ago)
insert into public.reviews (product_id, user_id, rating, body, verified_purchase, created_at, updated_at)
select p.id, u.id, r.rating, r.body, false,
       now() - make_interval(days => r.days_ago),
       now() - make_interval(days => r.days_ago)
from (values
  ('zen-bamboo-grove', 'amara.okafor@reviews.eaglestore.example', 5,
   'Arrived tall and healthy, packed so well not a single leaf was bent. It has put out two new shoots in a month on my bright bookshelf.', 41),
  ('zen-bamboo-grove', 'james.carter@reviews.eaglestore.example', 4,
   'Lovely plant and the pot looks great. Took a week to settle in and dropped a couple of lower leaves, but it is thriving now.', 23),
  ('zen-bamboo-grove', 'hannah.lee@reviews.eaglestore.example', 5,
   'Bought it for my office and everyone asks about it. Very easy to care for, I water it once a week.', 9),

  ('starlight-succulent', 'priya.shah@reviews.eaglestore.example', 5,
   'Perfect beginner plant. The colours are even nicer in person and the care card was genuinely useful.', 37),
  ('starlight-succulent', 'liam.becker@reviews.eaglestore.example', 4,
   'Small but very cute. A little smaller than I expected from the photo, but healthy and growing.', 18),
  ('starlight-succulent', 'chioma.eze@reviews.eaglestore.example', 5,
   'Second one I have ordered. Both arrived in perfect shape and sit happily on a sunny windowsill.', 4),

  ('silver-mist', 'elena.rossi@reviews.eaglestore.example', 5,
   'The silvery leaves are stunning in the evening light. It was potted in good soil, so I did not need to repot.', 44),
  ('silver-mist', 'noah.mensah@reviews.eaglestore.example', 3,
   'Nice plant, but a few leaf tips browned in the first two weeks. Customer support replied quickly with tips and it has recovered.', 27),
  ('silver-mist', 'amara.okafor@reviews.eaglestore.example', 4,
   'Healthy and full. Delivery took a day longer than promised, otherwise very happy with it.', 12),

  ('dessert-bloom', 'hannah.lee@reviews.eaglestore.example', 5,
   'The flowers opened a few days after it arrived and it has bloomed twice since. Worth the wait for the restock.', 52),
  ('dessert-bloom', 'james.carter@reviews.eaglestore.example', 4,
   'Beautiful and very low maintenance. Needs more sun than I thought, so I moved it next to the patio door.', 30),

  ('tropical-breeze', 'chioma.eze@reviews.eaglestore.example', 5,
   'Big, lush leaves and it makes the living room feel like a holiday. Arrived well wrapped even in cold weather.', 33),
  ('tropical-breeze', 'liam.becker@reviews.eaglestore.example', 4,
   'Very healthy plant. It likes humidity, so I keep it in the bathroom and it loves it there.', 21),
  ('tropical-breeze', 'priya.shah@reviews.eaglestore.example', 3,
   'Good plant, but one stem was snapped in transit. Support sorted it out quickly and the rest of the plant is growing well.', 15),
  ('tropical-breeze', 'elena.rossi@reviews.eaglestore.example', 5,
   'Exactly like the photos. Fast delivery and the leaves are a gorgeous deep green.', 6),

  ('golden-glow', 'noah.mensah@reviews.eaglestore.example', 5,
   'The golden leaves really brighten up my desk. Easy care and it has doubled in size since spring.', 40),
  ('golden-glow', 'hannah.lee@reviews.eaglestore.example', 4,
   'Lovely colour and a sturdy plant. I would like a slightly bigger pot option, but I am very happy with it.', 19),
  ('golden-glow', 'amara.okafor@reviews.eaglestore.example', 5,
   'Gave this as a housewarming gift and my friend loved it. It arrived looking like it came straight from a greenhouse.', 8),

  ('succulents', 'james.carter@reviews.eaglestore.example', 4,
   'A nice mix of shapes and colours. One was a bit small, but they have all rooted well and look great together.', 35),
  ('succulents', 'chioma.eze@reviews.eaglestore.example', 5,
   'Great value for a full set. They sit on my kitchen windowsill and need almost no attention.', 25),
  ('succulents', 'priya.shah@reviews.eaglestore.example', 5,
   'Healthy plants, clear care instructions and quick delivery. I will order again for gifts.', 11),
  ('succulents', 'noah.mensah@reviews.eaglestore.example', 3,
   'Good plants, but I overwatered one in the first week (my fault). The others are doing really well.', 3)
) as r(slug, email, rating, body, days_ago)
join public.products p on p.slug = r.slug
join public.users    u on u.email = r.email
on conflict (product_id, user_id) do update
  set rating     = excluded.rating,
      body       = excluded.body,
      updated_at = excluded.updated_at;

-- ------------------------------------------------------------ remove
-- To take the demo reviews and reviewers out again, run these two lines
-- (reviews go with their reviewer, because of "on delete cascade"):
--
-- delete from public.users where email like '%@reviews.eaglestore.example';
-- select count(*) as demo_users_left from public.users where email like '%@reviews.eaglestore.example';
