-- Çilek Park Cafe menü şeması
-- Bu dosyayı Supabase SQL Editor'de çalıştırın.
-- Yönetici kullanıcıyı Authentication > Users üzerinden
-- e-posta: yonetici@cilekpark.local şeklinde oluşturun.

create extension if not exists "pgcrypto";

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  name text not null,
  description text,
  price numeric(10, 2) not null default 0,
  image_url text,
  is_active boolean not null default true,
  is_sold_out boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists products_category_id_idx on public.products (category_id);

alter table public.categories enable row level security;
alter table public.products enable row level security;

drop policy if exists "Public can read categories" on public.categories;
create policy "Public can read categories"
  on public.categories
  for select
  using (true);

drop policy if exists "Authenticated can manage categories" on public.categories;
create policy "Authenticated can manage categories"
  on public.categories
  for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products"
  on public.products
  for select
  using (is_active = true);

drop policy if exists "Authenticated can read all products" on public.products;
create policy "Authenticated can read all products"
  on public.products
  for select
  to authenticated
  using (true);

drop policy if exists "Authenticated can insert products" on public.products;
create policy "Authenticated can insert products"
  on public.products
  for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated can update products" on public.products;
create policy "Authenticated can update products"
  on public.products
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated can delete products" on public.products;
create policy "Authenticated can delete products"
  on public.products
  for delete
  to authenticated
  using (true);

insert into storage.buckets (id, name, public)
values ('menu-images', 'menu-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can read menu images" on storage.objects;
create policy "Public can read menu images"
  on storage.objects
  for select
  using (bucket_id = 'menu-images');

drop policy if exists "Authenticated can upload menu images" on storage.objects;
create policy "Authenticated can upload menu images"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'menu-images');

drop policy if exists "Authenticated can update menu images" on storage.objects;
create policy "Authenticated can update menu images"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'menu-images')
  with check (bucket_id = 'menu-images');

drop policy if exists "Authenticated can delete menu images" on storage.objects;
create policy "Authenticated can delete menu images"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'menu-images');
