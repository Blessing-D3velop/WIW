create extension if not exists pgcrypto;

create table if not exists wiw_admins (email text primary key);

create or replace function wiw_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from wiw_admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

create table if not exists wiw_products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text,
  short_description text,
  description text,
  details text,
  price numeric(10,2) not null check (price >= 0),
  image_url text,
  image_path text,
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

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

create table if not exists wiw_gallery_images (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  storage_path text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create or replace function wiw_decrement_stock(p_id uuid, p_qty integer) returns void
language sql security definer set search_path = public as $$
  update wiw_products set stock = greatest(stock - p_qty, 0) where id = p_id;
$$;

revoke execute on function wiw_decrement_stock(uuid, integer) from public, anon, authenticated;
