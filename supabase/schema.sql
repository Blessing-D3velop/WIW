-- Women in Wellness Spa — Supabase schema
-- Every table/function/bucket is prefixed wiw_ / wiw- so it can never clash with another project in the same Supabase account.
-- Run this whole file once in Supabase: SQL Editor > New query > paste > Run.

create extension if not exists "pgcrypto";

-- ---------- wiw_admins ----------
create table if not exists wiw_admins (email text primary key);

create or replace function wiw_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from wiw_admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

-- ---------- wiw_products ----------
create table if not exists wiw_products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text,
  short_description text,
  description text,
  details text,                       -- one bullet per line
  price numeric(10,2) not null check (price >= 0),
  image_url text,
  image_path text,                    -- storage path, used when deleting
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- wiw_orders ----------
create table if not exists wiw_orders (
  id uuid primary key default gen_random_uuid(),
  order_no bigint generated always as identity,
  customer_name text not null,
  email text not null,
  phone text not null,
  delivery_method text not null check (delivery_method in ('collect','delivery')),
  address text,
  subtotal numeric(10,2) not null,
  shipping numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  status text not null default 'pending' check (status in ('pending','paid','failed','cancelled')),
  fulfilment text not null default 'new' check (fulfilment in ('new','packed','shipped','collected')),
  pf_payment_id text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists wiw_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references wiw_orders(id) on delete cascade,
  product_id uuid references wiw_products(id) on delete set null,
  name text not null,
  price numeric(10,2) not null,
  qty integer not null check (qty > 0)
);

-- ---------- wiw_bookings (R200 fee) ----------
create table if not exists wiw_bookings (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text,
  service text not null,
  preferred_date date not null,
  preferred_time text not null,
  notes text,
  fee numeric(10,2) not null default 200,
  status text not null default 'pending' check (status in ('pending','paid','failed','cancelled')),
  handled boolean not null default false,
  pf_payment_id text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- gallery ----------
create table if not exists wiw_gallery_images (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  storage_path text,                  -- null for the original images shipped with the site
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- stock helper (only the server / service role may call it) ----------
create or replace function wiw_decrement_stock(p_id uuid, p_qty integer) returns void
language sql security definer set search_path = public as $$
  update wiw_products set stock = greatest(stock - p_qty, 0) where id = p_id;
$$;
revoke execute on function wiw_decrement_stock(uuid, integer) from public, anon, authenticated;

-- ---------- row level security ----------
alter table wiw_admins enable row level security;
alter table wiw_products enable row level security;
alter table wiw_orders enable row level security;
alter table wiw_order_items enable row level security;
alter table wiw_bookings enable row level security;
alter table wiw_gallery_images enable row level security;

drop policy if exists "public read active wiw_products" on wiw_products;
create policy "public read active wiw_products" on wiw_products for select using (active or wiw_is_admin());
drop policy if exists "admin write wiw_products" on wiw_products;
create policy "admin write wiw_products" on wiw_products for all to authenticated using (wiw_is_admin()) with check (wiw_is_admin());

drop policy if exists "public read gallery" on wiw_gallery_images;
create policy "public read gallery" on wiw_gallery_images for select using (true);
drop policy if exists "admin write gallery" on wiw_gallery_images;
create policy "admin write gallery" on wiw_gallery_images for all to authenticated using (wiw_is_admin()) with check (wiw_is_admin());

-- wiw_orders / items / wiw_bookings: no public access at all. Created by the server (service role), managed by wiw_admins.
drop policy if exists "admin wiw_orders" on wiw_orders;
create policy "admin wiw_orders" on wiw_orders for all to authenticated using (wiw_is_admin()) with check (wiw_is_admin());
drop policy if exists "admin order items" on wiw_order_items;
create policy "admin order items" on wiw_order_items for all to authenticated using (wiw_is_admin()) with check (wiw_is_admin());
drop policy if exists "admin wiw_bookings" on wiw_bookings;
create policy "admin wiw_bookings" on wiw_bookings for all to authenticated using (wiw_is_admin()) with check (wiw_is_admin());

-- ---------- storage buckets ----------
insert into storage.buckets (id, name, public) values ('wiw-gallery','wiw-gallery',true), ('wiw-products','wiw-products',true)
on conflict (id) do nothing;

drop policy if exists "wiw public read site images" on storage.objects;
create policy "wiw public read site images" on storage.objects for select using (bucket_id in ('wiw-gallery','wiw-products'));
drop policy if exists "wiw admin upload site images" on storage.objects;
create policy "wiw admin upload site images" on storage.objects for insert to authenticated with check (bucket_id in ('wiw-gallery','wiw-products') and wiw_is_admin());
drop policy if exists "wiw admin update site images" on storage.objects;
create policy "wiw admin update site images" on storage.objects for update to authenticated using (bucket_id in ('wiw-gallery','wiw-products') and wiw_is_admin());
drop policy if exists "wiw admin delete site images" on storage.objects;
create policy "wiw admin delete site images" on storage.objects for delete to authenticated using (bucket_id in ('wiw-gallery','wiw-products') and wiw_is_admin());

-- ---------- starter data ----------
-- The 25 existing gallery photos, so the client can reorder / delete them from the dashboard.
insert into wiw_gallery_images (url, sort_order)
select 'images/image' || i || '.jpeg', i from generate_series(1, 25) i
where not exists (select 1 from wiw_gallery_images);

-- Demo wiw_products (no photos yet — upload them from the dashboard).
insert into wiw_products (name, category, short_description, description, details, price, stock, sort_order)
select * from (values
 ('Lavender Calm Body Oil','Body Care','Soothing massage and body oil for after-bath use.','A light, fast-absorbing body oil scented with lavender. Lovely as an after-shower ritual or to continue the calm of your massage at home.','100 ml bottle
Light, non-greasy finish
Apply to damp skin after bathing
Patch test before first use', 185.00, 20, 1),
 ('Rose & Clay Face Mask','Skin Care','Purifying clay mask that leaves skin soft and fresh.','A gentle clay mask with rose to help lift impurities and refresh dull skin. Use once or twice a week as part of a home facial.','75 ml tub
Suitable for most skin types
Apply to clean skin for 10 minutes, then rinse
Avoid the eye area', 210.00, 15, 2),
 ('Hydrating Face Serum','Skin Care','Lightweight daily serum for a dewy, hydrated look.','A lightweight serum designed to boost hydration under moisturiser. Pairs well with our facial treatments.','30 ml dropper bottle
Use morning and night
Suitable for most skin types', 320.00, 12, 3),
 ('Himalayan Bath Salts','Bath & Body','Mineral-rich salts for a long, slow soak.','Pink bath salts to dissolve into a warm bath for a relaxing end to the day.','500 g jar
Add two handfuls to a warm bath
Soak for 15–20 minutes', 145.00, 25, 4),
 ('Soy Aromatherapy Candle','Home & Ambience','Hand-poured soy candle for a spa feel at home.','A clean-burning soy candle with a soft, calming fragrance. Light it during a bath, a facial or a quiet evening.','200 g candle
Approx. 40 hours burn time
Trim the wick to 5 mm before lighting', 165.00, 18, 5),
 ('Exfoliating Body Scrub','Body Care','Sugar scrub that polishes and softens skin.','A sugar-based scrub to buff away dull skin, leaving it smooth and ready for body oil or moisturiser.','250 g tub
Use 1–2 times a week on damp skin
Avoid broken or irritated skin', 195.00, 14, 6)
) as v(name, category, short_description, description, details, price, stock, sort_order)
where not exists (select 1 from wiw_products);

-- ---------- after running this file ----------
-- 1) Authentication > Users > Add user  (the client's email + a strong password)
-- 2) Then run:  insert into wiw_admins (email) values ('client@example.com');
