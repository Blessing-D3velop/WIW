insert into storage.buckets (id, name, public)
values ('wiw-gallery', 'wiw-gallery', true), ('wiw-products', 'wiw-products', true)
on conflict (id) do nothing;

drop policy if exists "wiw public read site images" on storage.objects;
create policy "wiw public read site images" on storage.objects for select
using (bucket_id in ('wiw-gallery', 'wiw-products'));

drop policy if exists "wiw admin upload site images" on storage.objects;
create policy "wiw admin upload site images" on storage.objects for insert to authenticated
with check (bucket_id in ('wiw-gallery', 'wiw-products') and wiw_is_admin());

drop policy if exists "wiw admin update site images" on storage.objects;
create policy "wiw admin update site images" on storage.objects for update to authenticated
using (bucket_id in ('wiw-gallery', 'wiw-products') and wiw_is_admin());

drop policy if exists "wiw admin delete site images" on storage.objects;
create policy "wiw admin delete site images" on storage.objects for delete to authenticated
using (bucket_id in ('wiw-gallery', 'wiw-products') and wiw_is_admin());

insert into wiw_gallery_images (url, sort_order)
select 'images/image' || i || '.jpeg', i from generate_series(1, 25) as i
where not exists (select 1 from wiw_gallery_images);

insert into wiw_products (name, category, short_description, description, details, price, stock, sort_order)
select v.name, v.category, v.short_description, v.description, v.details, v.price, v.stock, v.sort_order
from (values
  ('Lavender Calm Body Oil', 'Body Care', 'Soothing massage and body oil for after-bath use.', 'A light, fast-absorbing body oil scented with lavender. Lovely as an after-shower ritual or to continue the calm of your massage at home.', E'100 ml bottle\nLight, non-greasy finish\nApply to damp skin after bathing\nPatch test before first use', 185.00, 20, 1),
  ('Rose and Clay Face Mask', 'Skin Care', 'Purifying clay mask that leaves skin soft and fresh.', 'A gentle clay mask with rose to help lift impurities and refresh dull skin. Use once or twice a week as part of a home facial.', E'75 ml tub\nSuitable for most skin types\nApply to clean skin for 10 minutes, then rinse\nAvoid the eye area', 210.00, 15, 2),
  ('Hydrating Face Serum', 'Skin Care', 'Lightweight daily serum for a dewy, hydrated look.', 'A lightweight serum designed to boost hydration under moisturiser. Pairs well with our facial treatments.', E'30 ml dropper bottle\nUse morning and night\nSuitable for most skin types', 320.00, 12, 3),
  ('Himalayan Bath Salts', 'Bath and Body', 'Mineral-rich salts for a long, slow soak.', 'Pink bath salts to dissolve into a warm bath for a relaxing end to the day.', E'500 g jar\nAdd two handfuls to a warm bath\nSoak for 15 to 20 minutes', 145.00, 25, 4),
  ('Soy Aromatherapy Candle', 'Home and Ambience', 'Hand-poured soy candle for a spa feel at home.', 'A clean-burning soy candle with a soft, calming fragrance. Light it during a bath, a facial or a quiet evening.', E'200 g candle\nApprox. 40 hours burn time\nTrim the wick to 5 mm before lighting', 165.00, 18, 5),
  ('Exfoliating Body Scrub', 'Body Care', 'Sugar scrub that polishes and softens skin.', 'A sugar-based scrub to buff away dull skin, leaving it smooth and ready for body oil or moisturiser.', E'250 g tub\nUse 1 to 2 times a week on damp skin\nAvoid broken or irritated skin', 195.00, 14, 6)
) as v(name, category, short_description, description, details, price, stock, sort_order)
where not exists (select 1 from wiw_products);
