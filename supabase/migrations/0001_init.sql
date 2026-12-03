-- MAHANDI TECH SUPPLIERS — core schema
-- Run with: supabase db push  (or paste into the Supabase SQL editor in order)
-- Re-runnable: every statement is guarded (create ... if not exists, create or replace,
-- drop ... if exists), so pasting this file into the SQL editor a second time is safe.

-- gen_random_uuid() ships in PostgreSQL 13+ core; no extension required.

-- =========================================================
-- Types
-- =========================================================
do $$ begin
  create type user_role as enum ('customer', 'staff', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type band as enum ('Apple', 'Samsung');
exception when duplicate_object then null; end $$;

do $$ begin
  create type device_condition as enum ('brand-new', 'certified-pre-owned');
exception when duplicate_object then null; end $$;

do $$ begin
  create type purchase_type as enum ('full', 'installment', 'trade-in');
exception when duplicate_object then null; end $$;

do $$ begin
  create type order_status as enum ('pending-contact', 'awaiting-payment', 'paid', 'shipped', 'delivered', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type trade_in_status as enum ('submitted', 'reviewing', 'approved', 'declined', 'completed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type installment_status as enum ('submitted', 'reviewing', 'approved', 'declined');
exception when duplicate_object then null; end $$;

do $$ begin
  create type chat_status as enum ('open', 'pending', 'resolved');
exception when duplicate_object then null; end $$;

do $$ begin
  create type sender_type as enum ('user', 'admin', 'ai', 'system');
exception when duplicate_object then null; end $$;

do $$ begin
  create type alert_status as enum ('active', 'notified', 'cancelled');
exception when duplicate_object then null; end $$;

-- =========================================================
-- Identity
-- =========================================================
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  country_code text,
  role user_role not null default 'customer',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'Home',
  recipient text not null,
  phone text not null,
  country_code text not null,
  city text not null,
  line1 text,
  landmark text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null,
  variant_id text,
  created_at timestamptz not null default now(),
  unique (user_id, product_id, variant_id)
);

-- =========================================================
-- Catalog
-- =========================================================
create table if not exists products (
  id text primary key,
  slug text not null unique,
  brand band not null,
  name text not null,
  family text not null,
  short_description text,
  description text,
  specs jsonb not null default '{}'::jsonb,
  highlights text[] not null default '{}',
  featured boolean not null default false,
  new_arrival boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists product_variants (
  id text primary key,
  product_id text not null references products(id) on delete cascade,
  sku text not null unique,
  storage text not null,
  color text not null,
  color_hex text,
  condition device_condition not null,
  price_usd_cents integer not null check (price_usd_cents >= 0),
  cost_usd_cents integer,
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists product_variants_product_idx on product_variants(product_id);

create table if not exists product_media (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references products(id) on delete cascade,
  url text not null,
  alt text,
  kind text not null default 'image' check (kind in ('image', 'video')),
  position integer not null default 0,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  country text not null,
  rating integer not null check (rating between 1 and 5),
  title text not null,
  body text not null,
  product_name text,
  order_reference text,
  verified boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'published', 'rejected')),
  created_at timestamptz not null default now()
);

-- =========================================================
-- Geography, currency, payments
-- =========================================================
create table if not exists countries (
  code text primary key,
  name text not null,
  currency text not null,
  flag text,
  dial_code text,
  cities text[] not null default '{}',
  delivery_eta text,
  shipping_usd_cents integer not null default 0,
  customs_note text,
  active boolean not null default true
);

create table if not exists currencies (
  code text primary key,
  label text not null,
  symbol text,
  decimals integer not null default 2,
  active boolean not null default true
);

create table if not exists exchange_rates (
  currency text primary key references currencies(code),
  units_per_usd numeric(14, 6) not null check (units_per_usd > 0),
  markup_bps integer not null default 0,
  source text not null default 'fallback' check (source in ('fallback', 'live', 'admin')),
  updated_at timestamptz not null default now()
);

create table if not exists fx_rate_history (
  id bigserial primary key,
  currency text not null,
  units_per_usd numeric(14, 6) not null,
  source text not null,
  recorded_at timestamptz not null default now()
);

create index if not exists fx_history_currency_idx on fx_rate_history(currency, recorded_at desc);

create table if not exists payment_methods (
  id text primary key,
  name text not null,
  instructions text,
  kind text,
  active boolean not null default true
);

create table if not exists country_payment_methods (
  country_code text not null references countries(code) on delete cascade,
  payment_method_id text not null references payment_methods(id) on delete cascade,
  position integer not null default 0,
  primary key (country_code, payment_method_id)
);

create table if not exists store_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

-- =========================================================
-- Orders
-- =========================================================
create table if not exists order_intents (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  phone text not null,
  email text,
  country_code text not null references countries(code),
  city text not null,
  address text,
  currency text not null references currencies(code),
  units_per_usd numeric(14, 6) not null,
  subtotal_usd_cents integer not null,
  shipping_usd_cents integer not null default 0,
  total_usd_cents integer not null,
  total_local numeric(14, 2) not null,
  payment_method text not null,
  purchase_type purchase_type not null default 'full',
  status order_status not null default 'pending-contact',
  notes text,
  tracking_note text,
  final_paid_amount numeric(14, 2),
  final_paid_currency text,
  reservation_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists order_intents_user_idx on order_intents(user_id, created_at desc);
create index if not exists order_intents_status_idx on order_intents(status, created_at desc);

create table if not exists order_items (
  id text primary key,
  order_id uuid not null references order_intents(id) on delete cascade,
  product_id text,
  variant_id text,
  product_snapshot jsonb not null,
  variant_snapshot jsonb not null,
  quantity integer not null check (quantity between 1 and 5),
  unit_price_usd_cents integer not null,
  unit_price_local numeric(14, 2) not null,
  purchase_type purchase_type not null default 'full',
  configuration jsonb,
  created_at timestamptz not null default now()
);

create index if not exists order_items_order_idx on order_items(order_id);

create table if not exists order_status_history (
  id bigserial primary key,
  order_id uuid not null references order_intents(id) on delete cascade,
  from_status order_status,
  to_status order_status not null,
  changed_by uuid references auth.users(id),
  note text,
  created_at timestamptz not null default now()
);

-- =========================================================
-- Trade-ins & installments
-- =========================================================
create table if not exists trade_in_valuation_rules (
  id uuid primary key default gen_random_uuid(),
  model_key text not null,
  base_value_usd_cents integer not null,
  battery_adjustments jsonb not null default '{}'::jsonb,
  condition_adjustments jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists trade_in_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  phone text not null,
  country_code text not null,
  current_brand band not null,
  current_model text not null,
  storage text not null,
  battery_health integer not null check (battery_health between 0 and 100),
  screen_condition text not null,
  body_condition text not null,
  target_product_slug text,
  estimate_min_usd_cents integer not null,
  estimate_max_usd_cents integer not null,
  approved_value_usd_cents integer,
  status trade_in_status not null default 'submitted',
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists installment_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  deposit_percent integer not null check (deposit_percent between 10 and 90),
  months integer not null check (months between 3 and 24),
  annual_admin_rate_bps integer not null default 800,
  active boolean not null default true
);

create table if not exists installment_applications (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  phone text not null,
  country_code text not null,
  product_slug text not null,
  product_name text,
  variant_id text not null,
  deposit_percent integer not null check (deposit_percent between 10 and 90),
  months integer not null check (months between 3 and 24),
  monthly_local numeric(14, 2) not null,
  currency text not null,
  status installment_status not null default 'submitted',
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =========================================================
-- Messaging
-- =========================================================
create table if not exists chat_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  visitor_name text,
  subject text not null default 'Client inquiry',
  status chat_status not null default 'open',
  reference text,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists chat_threads_user_idx on chat_threads(user_id, last_message_at desc);

create table if not exists chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references chat_threads(id) on delete cascade,
  sender_type sender_type not null,
  sender_id uuid,
  body text not null,
  metadata jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_thread_idx on chat_messages(thread_id, created_at);

-- =========================================================
-- Engagement & analytics
-- =========================================================
create table if not exists price_alerts (
  id uuid primary key default gen_random_uuid(),
  product_id text not null,
  variant_id text,
  phone text not null,
  email text,
  target_price_usd_cents integer,
  alert_type text not null check (alert_type in ('price-drop', 'back-in-stock')),
  status alert_status not null default 'active',
  created_at timestamptz not null default now()
);

create table if not exists analytics_sessions (
  id text primary key,
  country_code text,
  currency text,
  user_agent text,
  referrer text,
  created_at timestamptz not null default now()
);

create table if not exists analytics_events (
  id bigserial primary key,
  name text not null,
  path text,
  session_id text,
  country_code text,
  currency text,
  product_slug text,
  value_usd_cents integer,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create index if not exists analytics_events_name_idx on analytics_events(name, created_at desc);
create index if not exists analytics_events_session_idx on analytics_events(session_id);

create table if not exists daily_metric_rollups (
  day date not null,
  metric text not null,
  value numeric(18, 2) not null default 0,
  dimensions jsonb not null default '{}'::jsonb,
  primary key (day, metric, dimensions)
);

create table if not exists admin_audit_logs (
  id bigserial primary key,
  actor_id uuid references auth.users(id),
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

-- =========================================================
-- Functions & triggers
-- =========================================================
create or replace function is_staff()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from profiles
    where id = auth.uid() and role in ('admin', 'staff')
  );
$$;

create or replace function handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

create or replace function log_order_status_change()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    insert into order_status_history (order_id, from_status, to_status, changed_by, note)
    values (old.id, old.status, new.status, auth.uid(), new.tracking_note);
  end if;
  return new;
end;
$$;

drop trigger if exists order_status_audit on order_intents;
create trigger order_status_audit
  after update on order_intents
  for each row execute function log_order_status_change();

-- =========================================================
-- Row Level Security
-- =========================================================
alter table profiles enable row level security;
alter table addresses enable row level security;
alter table wishlists enable row level security;
alter table order_intents enable row level security;
alter table order_items enable row level security;
alter table order_status_history enable row level security;
alter table trade_in_requests enable row level security;
alter table installment_applications enable row level security;
alter table chat_threads enable row level security;
alter table chat_messages enable row level security;
alter table price_alerts enable row level security;
alter table reviews enable row level security;
alter table products enable row level security;
alter table product_variants enable row level security;
alter table product_media enable row level security;
alter table countries enable row level security;
alter table currencies enable row level security;
alter table exchange_rates enable row level security;
alter table payment_methods enable row level security;
alter table country_payment_methods enable row level security;
alter table store_settings enable row level security;
alter table analytics_events enable row level security;
alter table analytics_sessions enable row level security;
alter table admin_audit_logs enable row level security;

-- Profiles
drop policy if exists "profiles self read" on profiles;
create policy "profiles self read" on profiles for select using (auth.uid() = id or is_staff());
drop policy if exists "profiles self update" on profiles;
create policy "profiles self update" on profiles for update using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "profiles staff update" on profiles;
create policy "profiles staff update" on profiles for update using (is_staff());

-- Addresses / wishlists
drop policy if exists "addresses own" on addresses;
create policy "addresses own" on addresses for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "wishlists own" on wishlists;
create policy "wishlists own" on wishlists for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Orders: customers see their own; staff see all. Writes go through the server.
drop policy if exists "orders owner read" on order_intents;
create policy "orders owner read" on order_intents for select using (auth.uid() = user_id or is_staff());
drop policy if exists "orders staff write" on order_intents;
create policy "orders staff write" on order_intents for update using (is_staff());
drop policy if exists "order items owner read" on order_items;
create policy "order items owner read" on order_items for select
  using (exists (select 1 from order_intents o where o.id = order_items.order_id and (o.user_id = auth.uid() or is_staff())));
drop policy if exists "order history owner read" on order_status_history;
create policy "order history owner read" on order_status_history for select
  using (exists (select 1 from order_intents o where o.id = order_status_history.order_id and (o.user_id = auth.uid() or is_staff())));

-- Trade-ins & installments
drop policy if exists "tradeins owner read" on trade_in_requests;
create policy "tradeins owner read" on trade_in_requests for select using (auth.uid() = user_id or is_staff());
drop policy if exists "tradeins staff write" on trade_in_requests;
create policy "tradeins staff write" on trade_in_requests for update using (is_staff());
drop policy if exists "installments owner read" on installment_applications;
create policy "installments owner read" on installment_applications for select using (auth.uid() = user_id or is_staff());
drop policy if exists "installments staff write" on installment_applications;
create policy "installments staff write" on installment_applications for update using (is_staff());

-- Chat
drop policy if exists "threads owner read" on chat_threads;
create policy "threads owner read" on chat_threads for select using (auth.uid() = user_id or is_staff());
drop policy if exists "threads owner insert" on chat_threads;
create policy "threads owner insert" on chat_threads for insert with check (auth.uid() = user_id);
drop policy if exists "messages participant read" on chat_messages;
create policy "messages participant read" on chat_messages for select
  using (exists (select 1 from chat_threads t where t.id = chat_messages.thread_id and (t.user_id = auth.uid() or is_staff())));
drop policy if exists "messages user insert" on chat_messages;
create policy "messages user insert" on chat_messages for insert
  with check (
    sender_type = 'user'
    and exists (select 1 from chat_threads t where t.id = chat_messages.thread_id and t.user_id = auth.uid())
  );
drop policy if exists "messages staff insert" on chat_messages;
create policy "messages staff insert" on chat_messages for insert with check (is_staff());

-- Public read for catalog & settings
drop policy if exists "products public read" on products;
create policy "products public read" on products for select using (active);
drop policy if exists "variants public read" on product_variants;
create policy "variants public read" on product_variants for select using (active);
drop policy if exists "media public read" on product_media;
create policy "media public read" on product_media for select using (true);
drop policy if exists "countries public read" on countries;
create policy "countries public read" on countries for select using (active);
drop policy if exists "currencies public read" on currencies;
create policy "currencies public read" on currencies for select using (active);
drop policy if exists "rates public read" on exchange_rates;
create policy "rates public read" on exchange_rates for select using (true);
drop policy if exists "payment methods public read" on payment_methods;
create policy "payment methods public read" on payment_methods for select using (active);
drop policy if exists "country payment methods public read" on country_payment_methods;
create policy "country payment methods public read" on country_payment_methods for select using (true);
drop policy if exists "settings public read" on store_settings;
create policy "settings public read" on store_settings for select using (true);
drop policy if exists "reviews public read" on reviews;
create policy "reviews public read" on reviews for select using (status = 'published');

-- Staff-only management
drop policy if exists "products staff write" on products;
create policy "products staff write" on products for all using (is_staff()) with check (is_staff());
drop policy if exists "variants staff write" on product_variants;
create policy "variants staff write" on product_variants for all using (is_staff()) with check (is_staff());
drop policy if exists "media staff write" on product_media;
create policy "media staff write" on product_media for all using (is_staff()) with check (is_staff());
drop policy if exists "countries staff write" on countries;
create policy "countries staff write" on countries for all using (is_staff()) with check (is_staff());
drop policy if exists "currencies staff write" on currencies;
create policy "currencies staff write" on currencies for all using (is_staff()) with check (is_staff());
drop policy if exists "rates staff write" on exchange_rates;
create policy "rates staff write" on exchange_rates for all using (is_staff()) with check (is_staff());
drop policy if exists "payment methods staff write" on payment_methods;
create policy "payment methods staff write" on payment_methods for all using (is_staff()) with check (is_staff());
drop policy if exists "country payments staff write" on country_payment_methods;
create policy "country payments staff write" on country_payment_methods for all using (is_staff()) with check (is_staff());
drop policy if exists "settings staff write" on store_settings;
create policy "settings staff write" on store_settings for all using (is_staff()) with check (is_staff());
drop policy if exists "reviews staff write" on reviews;
create policy "reviews staff write" on reviews for all using (is_staff()) with check (is_staff());

-- Analytics: insert-only for the public, read for staff
drop policy if exists "analytics events insert" on analytics_events;
create policy "analytics events insert" on analytics_events for insert with check (true);
drop policy if exists "analytics events staff read" on analytics_events;
create policy "analytics events staff read" on analytics_events for select using (is_staff());
drop policy if exists "analytics sessions insert" on analytics_sessions;
create policy "analytics sessions insert" on analytics_sessions for insert with check (true);
drop policy if exists "analytics sessions staff read" on analytics_sessions;
create policy "analytics sessions staff read" on analytics_sessions for select using (is_staff());
drop policy if exists "audit staff read" on admin_audit_logs;
create policy "audit staff read" on admin_audit_logs for select using (is_staff());
drop policy if exists "alerts insert" on price_alerts;
create policy "alerts insert" on price_alerts for insert with check (true);
drop policy if exists "alerts staff read" on price_alerts;
create policy "alerts staff read" on price_alerts for select using (is_staff());
