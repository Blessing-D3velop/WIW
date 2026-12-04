create table if not exists wiw_service_categories (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  icon text not null default 'bloom' check (icon in ('massage','bloom','hand','drop','curve','star')),
  subtitle text,
  footnote text,
  two_col boolean not null default false,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists wiw_services (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references wiw_service_categories(id) on delete cascade,
  name text not null,
  detail text,
  price_text text not null,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists wiw_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price_text text not null,
  description text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists wiw_reviews (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  rating smallint not null check (rating between 1 and 5),
  body text not null,
  service text,
  reply text,
  status text not null default 'pending' check (status in ('pending','approved','declined')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create table if not exists wiw_review_throttle (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);

alter table wiw_service_categories enable row level security;
alter table wiw_services enable row level security;
alter table wiw_packages enable row level security;
alter table wiw_reviews enable row level security;
alter table wiw_review_throttle enable row level security;

drop policy if exists "wiw read categories" on wiw_service_categories;
create policy "wiw read categories" on wiw_service_categories for select using (active or wiw_is_admin());
drop policy if exists "wiw admin categories" on wiw_service_categories;
create policy "wiw admin categories" on wiw_service_categories for all to authenticated using (wiw_is_admin()) with check (wiw_is_admin());

drop policy if exists "wiw read services" on wiw_services;
create policy "wiw read services" on wiw_services for select using (active or wiw_is_admin());
drop policy if exists "wiw admin services" on wiw_services;
create policy "wiw admin services" on wiw_services for all to authenticated using (wiw_is_admin()) with check (wiw_is_admin());

drop policy if exists "wiw read packages" on wiw_packages;
create policy "wiw read packages" on wiw_packages for select using (active or wiw_is_admin());
drop policy if exists "wiw admin packages" on wiw_packages;
create policy "wiw admin packages" on wiw_packages for all to authenticated using (wiw_is_admin()) with check (wiw_is_admin());

drop policy if exists "wiw read approved reviews" on wiw_reviews;
create policy "wiw read approved reviews" on wiw_reviews for select using (status = 'approved' or wiw_is_admin());
drop policy if exists "wiw admin reviews" on wiw_reviews;
create policy "wiw admin reviews" on wiw_reviews for all to authenticated using (wiw_is_admin()) with check (wiw_is_admin());
