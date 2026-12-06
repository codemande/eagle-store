-- Optional: realistic stock for the 7 original plants, so the shop shows its
-- stock labels ("Only 3 left", "Out of stock"). Run AFTER shop-features.sql.
-- SQL Editor > New query > paste > Run. It is one statement.
--
-- Only these 7 products get stock tracking switched on. Change the numbers if
-- you like, or switch tracking off per product in Admin dashboard > Products >
-- Edit > "Track stock". Running it again resets these 7 to these numbers.
update public.products
set track_stock = true,
    stock = case slug
      when 'zen-bamboo-grove'    then 24
      when 'starlight-succulent' then 3
      when 'silver-mist'         then 18
      when 'dessert-bloom'       then 0
      when 'tropical-breeze'     then 12
      when 'golden-glow'         then 5
      when 'succulents'          then 30
    end,
    updated_at = now()
where slug in ('zen-bamboo-grove', 'starlight-succulent', 'silver-mist', 'dessert-bloom',
               'tropical-breeze', 'golden-glow', 'succulents');
