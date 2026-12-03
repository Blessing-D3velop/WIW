alter table wiw_admins enable row level security;
alter table wiw_products enable row level security;
alter table wiw_orders enable row level security;
alter table wiw_order_items enable row level security;
alter table wiw_bookings enable row level security;
alter table wiw_gallery_images enable row level security;

drop policy if exists "wiw read products" on wiw_products;
create policy "wiw read products" on wiw_products for select using (active or wiw_is_admin());
drop policy if exists "wiw admin products" on wiw_products;
create policy "wiw admin products" on wiw_products for all to authenticated using (wiw_is_admin()) with check (wiw_is_admin());

drop policy if exists "wiw read gallery" on wiw_gallery_images;
create policy "wiw read gallery" on wiw_gallery_images for select using (true);
drop policy if exists "wiw admin gallery" on wiw_gallery_images;
create policy "wiw admin gallery" on wiw_gallery_images for all to authenticated using (wiw_is_admin()) with check (wiw_is_admin());

drop policy if exists "wiw admin orders" on wiw_orders;
create policy "wiw admin orders" on wiw_orders for all to authenticated using (wiw_is_admin()) with check (wiw_is_admin());

drop policy if exists "wiw admin order items" on wiw_order_items;
create policy "wiw admin order items" on wiw_order_items for all to authenticated using (wiw_is_admin()) with check (wiw_is_admin());

drop policy if exists "wiw admin bookings" on wiw_bookings;
create policy "wiw admin bookings" on wiw_bookings for all to authenticated using (wiw_is_admin()) with check (wiw_is_admin());
