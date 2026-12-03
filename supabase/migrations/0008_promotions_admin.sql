-- MAHANDI TECH SUPPLIERS — promotions, bulk discounts, customer updates, account safety.
-- Re-runnable: every statement is guarded.

-- =========================================================
-- Profiles: WhatsApp updates opt-in, blocking, last seen
-- =========================================================
alter table profiles add column if not exists whatsapp_opt_in boolean not null default false;
alter table profiles add column if not exists whatsapp_opt_in_at timestamptz;
alter table profiles add column if not exists blocked boolean not null default false;
alter table profiles add column if not exists blocked_reason text;
alter table profiles add column if not exists blocked_at timestamptz;
alter table profiles add column if not exists last_seen_at timestamptz;

create index if not exists profiles_whatsapp_opt_in_idx on profiles (whatsapp_opt_in) where whatsapp_opt_in;

-- SECURITY: "profiles self update" lets a signed-in customer update their own
-- row through the public API. Without this guard they could set role = 'admin'
-- or clear their own block. Only an admin (or the service role, which has no
-- auth.uid()) may change role or block status.
create or replace function protect_profile_privileges()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  actor_role user_role;
begin
  if auth.uid() is null then
    return new; -- service role / SQL editor
  end if;
  select role into actor_role from profiles where id = auth.uid();
  if new.role is distinct from old.role and coalesce(actor_role::text, '') <> 'admin' then
    raise exception 'Only an administrator can change roles';
  end if;
  if (new.blocked is distinct from old.blocked or new.blocked_reason is distinct from old.blocked_reason)
     and coalesce(actor_role::text, '') <> 'admin' then
    raise exception 'Only an administrator can block or unblock accounts';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_privileges on profiles;
create trigger profiles_protect_privileges
  before update on profiles
  for each row execute function protect_profile_privileges();

-- New accounts carry phone, country and WhatsApp consent from the sign-up form.
create or replace function handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  opt_in boolean := coalesce((new.raw_user_meta_data->>'whatsapp_opt_in')::boolean, false);
begin
  insert into public.profiles (id, full_name, avatar_url, phone, country_code, whatsapp_opt_in, whatsapp_opt_in_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url',
    nullif(new.raw_user_meta_data->>'phone', ''),
    nullif(upper(new.raw_user_meta_data->>'country_code'), ''),
    opt_in,
    case when opt_in then now() else null end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- =========================================================
-- Promotions
-- =========================================================
create table if not exists promotions (
  id text primary key default gen_random_uuid()::text,
  title text not null,
  subtitle text,
  badge text,
  discount_percent numeric(5, 2) not null check (discount_percent > 0 and discount_percent <= 70),
  scope text not null default 'all' check (scope in ('all', 'brand', 'products')),
  brand text check (brand in ('Apple', 'Samsung')),
  product_slugs text[] not null default '{}',
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  active boolean not null default true,
  theme text not null default 'gold' check (theme in ('festive', 'gold', 'flash')),
  show_banner boolean not null default true,
  priority integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists promotions_window_idx on promotions (active, starts_at, ends_at);

alter table promotions enable row level security;
drop policy if exists "promotions public read" on promotions;
create policy "promotions public read" on promotions for select using (active);
drop policy if exists "promotions staff write" on promotions;
create policy "promotions staff write" on promotions for all using (is_staff()) with check (is_staff());

-- December festive sale, seeded once; edit or switch it off in /admin/promotions.
insert into promotions (id, title, subtitle, badge, discount_percent, scope, starts_at, ends_at, theme, show_banner, priority)
values (
  'december-festive',
  'December Festive Sale',
  'Up to 30% off flagship iPhone & Galaxy devices — this month only.',
  'Festive -30%',
  30,
  'all',
  '2026-12-01 00:00:00+03',
  '2026-12-31 23:59:59+03',
  'festive',
  true,
  10
)
on conflict (id) do nothing;

-- Bulk tiers: buy more devices, save more. Edit in /admin/promotions.
insert into store_settings (key, value) values
  ('bulk_discounts', '{"tiers":[{"minQuantity":2,"percent":5},{"minQuantity":3,"percent":8},{"minQuantity":5,"percent":12}]}'::jsonb)
on conflict (key) do nothing;

-- Orders remember what was saved.
alter table order_intents add column if not exists discount_usd_cents integer not null default 0;
alter table order_intents add column if not exists discount_details jsonb;

-- =========================================================
-- WhatsApp update broadcasts
-- =========================================================
create table if not exists broadcasts (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'announcement' check (kind in ('announcement', 'promotion', 'new-device', 'restock')),
  title text not null,
  message text not null,
  channel text not null default 'manual' check (channel in ('manual', 'cloud-api')),
  audience_count integer not null default 0,
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  status text not null default 'draft' check (status in ('draft', 'sending', 'sent', 'partial', 'failed')),
  results jsonb,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

alter table broadcasts enable row level security;
drop policy if exists "broadcasts staff read" on broadcasts;
create policy "broadcasts staff read" on broadcasts for select using (is_staff());

-- =========================================================
-- Migration ledger used by /admin/database
-- =========================================================
create table if not exists app_migrations (
  name text primary key,
  applied_at timestamptz not null default now()
);
alter table app_migrations enable row level security;

-- Traffic queries by day.
create index if not exists analytics_events_created_idx on analytics_events (created_at desc);
