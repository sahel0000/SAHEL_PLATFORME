-- Sahel — multi-tenant e-commerce SaaS for Algeria. Core schema.
-- extensions live in their own schema so the least-privilege hardening migration never revokes their functions
create schema if not exists extensions;
grant usage on schema extensions to anon, authenticated;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create type store_status as enum ('pending','active','rejected','suspended');
create type payment_status as enum ('pending','approved','rejected');
create type order_status as enum ('new','confirmed','preparing','shipped','delivered','cancelled','returned');
create type delivery_type as enum ('home','office');
create type review_status as enum ('pending','approved','hidden');
create type coupon_type as enum ('percent','fixed','free_delivery');

create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- geography (global, read-only for tenants) ----------
create table wilayas (
  code smallint primary key check (code between 1 and 69),
  name_ar text not null, name_fr text not null, is_active boolean not null default true
);
create table communes (
  id uuid primary key default gen_random_uuid(),
  wilaya_code smallint not null references wilayas(code) on delete cascade,
  name_ar text not null, name_fr text not null,
  unique (wilaya_code, name_fr)
);
create index communes_wilaya_idx on communes(wilaya_code);

-- ---------- identity ----------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 100),
  phone text check (phone is null or phone ~ '^[0-9+ ]{8,16}$'),
  language text not null default 'ar' check (language in ('ar','fr','en')),
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on profiles for each row execute function set_updated_at();

create table super_admins (user_id uuid primary key references auth.users(id) on delete cascade, granted_at timestamptz not null default now());

create table merchants (
  user_id uuid primary key references auth.users(id) on delete cascade,
  business_name text, is_suspended boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- platform ----------
create table platform_settings (
  key text primary key, value jsonb not null, is_public boolean not null default false,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id)
);
insert into platform_settings(key,value,is_public) values
  ('platform_name','"Sahel"',true), ('subscription_price_dzd','500',true), ('subscription_days','30',true), ('free_product_limit','3',true),
  ('announcement','null',true), ('policies','{"terms_ar":null,"terms_fr":null,"terms_en":null,"privacy_ar":null,"privacy_fr":null,"privacy_en":null}',true);

-- Platform fee payment instructions are entered by the Super Admin only (nothing invented here)
create table platform_payment_methods (
  method text primary key check (method in ('baridimob','ccp','rip')),
  is_active boolean not null default false, account_holder text, account_number text,
  instructions_ar text, instructions_fr text, instructions_en text, updated_at timestamptz not null default now()
);
insert into platform_payment_methods(method) values ('baridimob'),('ccp'),('rip');

-- ---------- stores ----------
create table stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$'),
  name text not null check (char_length(name) between 2 and 80),
  status store_status not null default 'pending',
  description text, logo_path text, banner_path text,
  primary_color text not null default '#F28C28' check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  contact_phone text, whatsapp text, contact_email text,
  social jsonb not null default '{}',
  seo_title text, seo_description text,
  policies text, terms text,
  next_order_number integer not null default 1,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index stores_owner_idx on stores(owner_id);
create trigger stores_updated before update on stores for each row execute function set_updated_at();

create table store_settings (
  store_id uuid primary key references stores(id) on delete cascade,
  currency text not null default 'DZD',
  free_delivery_threshold integer check (free_delivery_threshold is null or free_delivery_threshold > 0),
  delivery_conditions text,
  allow_guest_reviews boolean not null default true,
  updated_at timestamptz not null default now()
);

create table store_payment_methods (  -- customer -> merchant payment methods, configured per store
  store_id uuid not null references stores(id) on delete cascade,
  method text not null check (method in ('cod','ccp','baridimob','rip','other')),
  is_active boolean not null default false,
  label text, account_holder text, account_number text, instructions text,
  primary key (store_id, method)
);

create table store_domains (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  domain text not null unique check (domain ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'),
  verification_token text not null default encode(extensions.gen_random_bytes(16),'hex'),
  verified_at timestamptz, last_check_at timestamptz, last_check_error text,
  created_at timestamptz not null default now()
);
create index store_domains_store_idx on store_domains(store_id);

-- ---------- subscriptions: free plan (3 products) + paid plan 500 DZD / 30 days, manual verification ----------
create table subscription_payments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  submitted_by uuid not null references auth.users(id),
  amount_dzd integer not null check (amount_dzd > 0),
  method text not null check (method in ('baridimob','ccp','rip')),
  reference text not null check (char_length(reference) between 3 and 100),
  proof_path text not null,
  status payment_status not null default 'pending',
  admin_note text, rejection_reason text,
  submitted_at timestamptz not null default now(), reviewed_at timestamptz, reviewed_by uuid references auth.users(id),
  check (status <> 'rejected' or rejection_reason is not null)
);
create index sub_payments_status_idx on subscription_payments(status, submitted_at desc);
create index sub_payments_store_idx on subscription_payments(store_id);

create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  status text not null default 'active' check (status in ('active','suspended')),
  starts_at timestamptz not null, expires_at timestamptz not null check (expires_at > starts_at),
  payment_id uuid references subscription_payments(id) on delete set null,
  note text, created_by uuid references auth.users(id), created_at timestamptz not null default now()
);
create index subscriptions_store_idx on subscriptions(store_id, expires_at desc);

-- ---------- staff ----------
create table staff_roles (code text primary key, name_ar text not null, name_fr text not null, name_en text not null, permissions text[] not null);
insert into staff_roles(code,name_ar,name_fr,name_en,permissions) values
 ('store_manager','مدير المتجر','Responsable boutique','Store manager', array['products.manage','orders.view','orders.manage','inventory.manage','delivery.manage','coupons.manage','reviews.moderate','analytics.view','settings.manage']),
 ('order_manager','مسؤول الطلبات','Gestionnaire commandes','Order manager', array['orders.view','orders.manage']),
 ('product_manager','مسؤول المنتجات','Gestionnaire produits','Product manager', array['products.manage','inventory.manage']),
 ('delivery_manager','مسؤول التوصيل','Gestionnaire livraison','Delivery manager', array['delivery.manage','orders.view']),
 ('inventory_manager','مسؤول المخزون','Gestionnaire stock','Inventory manager', array['inventory.manage']),
 ('viewer','مشاهد','Lecteur','Viewer', array['orders.view','analytics.view']);

create table staff_members (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null references staff_roles(code),
  permissions text[] not null default '{}',   -- granular, initialised from the role template and editable
  is_active boolean not null default true,
  invited_by uuid references auth.users(id), created_at timestamptz not null default now(),
  unique (store_id, user_id)
);
create index staff_user_idx on staff_members(user_id) where is_active;

-- ---------- catalogue ----------
create table categories (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  name text not null, slug text not null, sort_order int not null default 0, is_active boolean not null default true,
  unique (store_id, slug)
);
create table products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  category_id uuid references categories(id) on delete set null,
  title text not null check (char_length(title) between 2 and 160),
  description text, video_url text,
  price_dzd integer not null check (price_dzd >= 0),           -- regular price
  sale_price_dzd integer check (sale_price_dzd is null or (sale_price_dzd >= 0)),  -- discounted price
  sku text, track_stock boolean not null default true, stock integer not null default 0 check (stock >= 0),
  low_stock_threshold integer not null default 3,
  is_published boolean not null default false, is_featured boolean not null default false,
  rating_avg numeric(3,2) not null default 0, rating_count integer not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (sale_price_dzd is null or sale_price_dzd <= price_dzd)
);
create index products_store_idx on products(store_id, is_published, created_at desc);
create index products_title_trgm on products using gin(title extensions.gin_trgm_ops);
create unique index products_sku_uidx on products(store_id, sku) where sku is not null;
create trigger products_updated before update on products for each row execute function set_updated_at();

create table product_variants (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  attributes jsonb not null check (jsonb_typeof(attributes) = 'object'),   -- e.g. {"color":"Black","size":"M"}
  sku text, price_dzd integer check (price_dzd is null or price_dzd >= 0),   -- null => product price
  stock integer not null default 0 check (stock >= 0),
  image_path text, is_available boolean not null default true,
  created_at timestamptz not null default now()
);
create index variants_product_idx on product_variants(product_id);
create unique index variants_sku_uidx on product_variants(store_id, sku) where sku is not null;

create table product_images (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  path text not null, color text,           -- color links an image to a color variant
  sort_order int not null default 0
);
create index product_images_idx on product_images(product_id, sort_order);

create table inventory_movements (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  variant_id uuid references product_variants(id) on delete set null,
  delta integer not null, reason text not null, order_id uuid,
  created_by uuid references auth.users(id), created_at timestamptz not null default now()
);
create index inv_store_idx on inventory_movements(store_id, created_at desc);

-- ---------- delivery (per merchant, per wilaya) ----------
create table delivery_settings (  -- kept 1:1 with store_settings for delivery-specific flags
  store_id uuid primary key references stores(id) on delete cascade,
  home_enabled boolean not null default true, office_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
create table delivery_wilayas (
  store_id uuid not null references stores(id) on delete cascade,
  wilaya_code smallint not null references wilayas(code),
  is_available boolean not null default false,
  home_price integer check (home_price is null or home_price >= 0),
  office_price integer check (office_price is null or office_price >= 0),
  eta_days_min smallint, eta_days_max smallint,
  primary key (store_id, wilaya_code)
);
create table delivery_communes (
  store_id uuid not null references stores(id) on delete cascade,
  commune_id uuid not null references communes(id) on delete cascade,
  is_available boolean not null default true, home_price integer check (home_price is null or home_price >= 0),
  primary key (store_id, commune_id)
);

-- ---------- coupons ----------
create table coupons (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9_-]{3,30}$'),
  type coupon_type not null, value integer not null default 0 check (value >= 0),
  starts_at timestamptz, expires_at timestamptz, usage_limit integer check (usage_limit is null or usage_limit > 0),
  used_count integer not null default 0, min_order_dzd integer not null default 0,
  product_ids uuid[] not null default '{}', category_ids uuid[] not null default '{}',
  is_active boolean not null default true, created_at timestamptz not null default now(),
  unique (store_id, code),
  check (type = 'free_delivery' or value > 0), check (type <> 'percent' or value <= 100)
);

-- ---------- customers & orders (guest checkout: no accounts, no e-mail) ----------
create table customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  full_name text not null, phone text not null, wilaya_code smallint references wilayas(code),
  orders_count integer not null default 0, total_spent_dzd bigint not null default 0,
  created_at timestamptz not null default now(), unique (store_id, phone)
);
create table orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  customer_id uuid references customers(id) on delete set null,
  order_number integer not null,
  reference text not null unique default upper(encode(extensions.gen_random_bytes(5),'hex')),   -- shown to the customer
  customer_name text not null, customer_phone text not null,
  wilaya_code smallint not null references wilayas(code), commune text not null, address text not null,
  delivery_type delivery_type not null,
  subtotal_dzd integer not null, delivery_price_dzd integer not null default 0, discount_dzd integer not null default 0, total_dzd integer not null,
  coupon_id uuid references coupons(id) on delete set null,
  payment_method text not null, status order_status not null default 'new',
  internal_notes text, stock_restored boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (store_id, order_number)
);
create index orders_store_idx on orders(store_id, status, created_at desc);
create index orders_phone_idx on orders(store_id, customer_phone);
create trigger orders_updated before update on orders for each row execute function set_updated_at();
create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  store_id uuid not null references stores(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  variant_id uuid references product_variants(id) on delete set null,
  title text not null, attributes jsonb not null default '{}', sku text,
  quantity integer not null check (quantity > 0), unit_price_dzd integer not null check (unit_price_dzd >= 0)
);
create index order_items_order_idx on order_items(order_id);
create table coupon_usages (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references coupons(id) on delete cascade, order_id uuid not null references orders(id) on delete cascade,
  store_id uuid not null references stores(id) on delete cascade, discount_dzd integer not null, created_at timestamptz not null default now(),
  unique (order_id)
);

-- ---------- reviews ----------
create table product_reviews (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  order_item_id uuid not null unique references order_items(id) on delete cascade,   -- one review per purchased item
  customer_name text not null, rating smallint not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 1500), photo_path text,
  status review_status not null default 'pending', reported boolean not null default false, report_reason text,
  created_at timestamptz not null default now()
);
create index reviews_product_idx on product_reviews(product_id, status, created_at desc);

-- ---------- notifications & audit ----------
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  store_id uuid references stores(id) on delete cascade,
  type text not null, title text not null, body text, data jsonb not null default '{}',
  read_at timestamptz, created_at timestamptz not null default now()
);
create index notifications_user_idx on notifications(user_id, created_at desc);
create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references stores(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null, entity text not null, entity_id text, details jsonb,
  created_at timestamptz not null default now()
);
create index audit_store_idx on audit_logs(store_id, created_at desc);
create index audit_created_idx on audit_logs(created_at desc);
