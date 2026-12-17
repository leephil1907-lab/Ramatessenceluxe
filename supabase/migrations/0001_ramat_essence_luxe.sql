-- Ramat Essence Luxe commerce schema.
-- Run this migration in the dedicated Ramat Essence Luxe Supabase project.
-- No product, customer, payment or bank-account data is seeded; confirmed support contact is configured below.

create extension if not exists pgcrypto;

create table if not exists public.store_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  slug text not null unique,
  name text not null,
  brand text not null,
  category text not null check (category in ('men','women','unisex','designer','eau-de-parfum','eau-de-toilette','gift-sets')),
  concentration text,
  description text not null,
  notes jsonb not null default '[]'::jsonb,
  size_ml integer not null check (size_ml > 0),
  price_kobo bigint not null check (price_kobo >= 0),
  compare_at_kobo bigint check (compare_at_kobo is null or compare_at_kobo >= price_kobo),
  currency text not null default 'NGN' check (currency = 'NGN'),
  image_url text not null,
  gallery_urls jsonb not null default '[]'::jsonb,
  stock_qty integer not null default 0 check (stock_qty >= 0),
  active boolean not null default false,
  featured boolean not null default false,
  new_arrival boolean not null default false,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  fee_kobo bigint not null default 0 check (fee_kobo >= 0),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  checkout_token text not null unique default encode(gen_random_bytes(24), 'hex'),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  delivery_zone text not null,
  delivery_address text not null,
  customer_note text,
  currency text not null default 'NGN' check (currency = 'NGN'),
  subtotal_kobo bigint not null check (subtotal_kobo >= 0),
  delivery_fee_kobo bigint not null default 0 check (delivery_fee_kobo >= 0),
  total_kobo bigint not null check (total_kobo >= 0),
  payment_method text not null check (payment_method in ('paystack','bank_transfer')),
  payment_status text not null default 'pending' check (payment_status in ('pending','awaiting_verification','paid','failed','refunded','cancelled')),
  order_status text not null default 'pending' check (order_status in ('pending','processing','fulfilled','cancelled','refunded')),
  paystack_reference text unique,
  bank_transfer_evidence_path text,
  paid_at timestamptz,
  fulfilled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  product_name text not null,
  product_brand text not null,
  product_sku text not null,
  product_size_ml integer not null,
  unit_price_kobo bigint not null check (unit_price_kobo >= 0),
  quantity integer not null check (quantity > 0),
  line_total_kobo bigint not null check (line_total_kobo >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  event_type text not null,
  note text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete set null,
  customer_name text not null,
  rating integer not null check (rating between 1 and 5),
  review_text text not null,
  verified boolean not null default false,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at before update on public.products for each row execute function public.set_updated_at();
drop trigger if exists delivery_zones_updated_at on public.delivery_zones;
create trigger delivery_zones_updated_at before update on public.delivery_zones for each row execute function public.set_updated_at();
drop trigger if exists orders_updated_at on public.orders;
create trigger orders_updated_at before update on public.orders for each row execute function public.set_updated_at();

create or replace function public.is_admin() returns boolean language sql stable as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

alter table public.store_settings enable row level security;
alter table public.products enable row level security;
alter table public.delivery_zones enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;
alter table public.reviews enable row level security;
alter table public.admin_audit_logs enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.store_settings, public.products, public.delivery_zones, public.reviews to anon, authenticated;
grant select, insert, update, delete on public.store_settings, public.products, public.delivery_zones, public.orders, public.order_items, public.order_events, public.reviews, public.admin_audit_logs to authenticated;

drop policy if exists public_read_public_settings on public.store_settings;
create policy public_read_public_settings on public.store_settings for select using (is_public = true);
drop policy if exists admin_manage_settings on public.store_settings;
create policy admin_manage_settings on public.store_settings for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists public_read_active_products on public.products;
create policy public_read_active_products on public.products for select using (active = true);
drop policy if exists admin_manage_products on public.products;
create policy admin_manage_products on public.products for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists public_read_active_zones on public.delivery_zones;
create policy public_read_active_zones on public.delivery_zones for select using (active = true);
drop policy if exists admin_manage_zones on public.delivery_zones;
create policy admin_manage_zones on public.delivery_zones for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists admin_read_orders on public.orders;
create policy admin_read_orders on public.orders for select using (public.is_admin());
drop policy if exists admin_update_orders on public.orders;
create policy admin_update_orders on public.orders for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists admin_read_order_items on public.order_items;
create policy admin_read_order_items on public.order_items for select using (public.is_admin());
drop policy if exists admin_read_order_events on public.order_events;
create policy admin_read_order_events on public.order_events for select using (public.is_admin());
drop policy if exists admin_manage_reviews on public.reviews;
create policy admin_manage_reviews on public.reviews for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists public_read_published_reviews on public.reviews;
create policy public_read_published_reviews on public.reviews for select using (published = true and verified = true);
drop policy if exists admin_manage_audit_logs on public.admin_audit_logs;
create policy admin_manage_audit_logs on public.admin_audit_logs for all using (public.is_admin()) with check (public.is_admin());

-- Product images are readable publicly but writable only by admins.
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('bank-evidence', 'bank-evidence', false) on conflict (id) do nothing;
drop policy if exists public_read_product_images on storage.objects;
create policy public_read_product_images on storage.objects for select using (bucket_id = 'product-images');
drop policy if exists admin_insert_product_images on storage.objects;
create policy admin_insert_product_images on storage.objects for insert with check (bucket_id = 'product-images' and public.is_admin());
drop policy if exists admin_update_product_images on storage.objects;
create policy admin_update_product_images on storage.objects for update using (bucket_id = 'product-images' and public.is_admin()) with check (bucket_id = 'product-images' and public.is_admin());
drop policy if exists admin_delete_product_images on storage.objects;
create policy admin_delete_product_images on storage.objects for delete using (bucket_id = 'product-images' and public.is_admin());

insert into public.store_settings(key,value,is_public) values
  ('brand','{"name":"Ramat Essence Luxe","tagline":"Discover your signature. Define your presence."}'::jsonb,true),
  ('contact','{"email":"Kadriramat44@gmail.com","whatsapp":"09066197997"}'::jsonb,true),
  ('social','{}'::jsonb,true),
  ('payments','{"currency":"NGN","paystackPublicKey":"","bankName":"","accountName":"","accountNumber":""}'::jsonb,true),
  ('delivery','{"zones":[]}'::jsonb,true),
  ('seo','{"title":"Ramat Essence Luxe | Luxury fragrance store","description":"Original branded perfumes delivered across supported locations in Nigeria.","keywords":"original perfumes Nigeria, luxury fragrance store, perfume delivery Nigeria"}'::jsonb,true),
  ('analytics','{}'::jsonb,true)
on conflict (key) do nothing;

create or replace function public.finalize_paid_order(p_order_id uuid, p_reference text) returns void language plpgsql security definer set search_path = public as $$
declare item record;
begin
  if exists (select 1 from public.orders where id = p_order_id and payment_status = 'paid') then return; end if;
  for item in select product_id, quantity from public.order_items where order_id = p_order_id loop
    update public.products set stock_qty = stock_qty - item.quantity, updated_at = now() where id = item.product_id and stock_qty >= item.quantity;
    if not found then raise exception 'Insufficient stock while finalising order'; end if;
  end loop;
  update public.orders set payment_status = 'paid', order_status = 'processing', paystack_reference = coalesce(p_reference, paystack_reference), paid_at = now(), updated_at = now() where id = p_order_id;
  insert into public.order_events(order_id, event_type, metadata) values (p_order_id, 'payment_verified', jsonb_build_object('reference', p_reference));
end; $$;
revoke all on function public.finalize_paid_order(uuid,text) from public;
grant execute on function public.finalize_paid_order(uuid,text) to service_role;

create index if not exists products_active_featured_idx on public.products(active, featured, created_at desc);
create index if not exists products_category_idx on public.products(category);
create index if not exists orders_status_idx on public.orders(order_status, payment_status, created_at desc);
create index if not exists order_items_order_idx on public.order_items(order_id);
