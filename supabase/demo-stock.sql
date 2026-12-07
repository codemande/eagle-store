-- Optional sample stock levels for the seeded products (run after shop-features.sql).
-- Re-running resets them to these values.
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
