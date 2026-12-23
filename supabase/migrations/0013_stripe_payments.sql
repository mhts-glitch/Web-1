-- 0013 — Stripe payments for buyers abroad (every continent except Africa).
-- Replaces Paystack. Written by the server only: row level security is on and
-- there are no policies, so the public keys cannot read any of these tables.
-- Safe to run more than once.

-- ---------------------------------------------------------------- Payments
-- One row per Stripe Checkout Session (one attempt to pay an order).
create table if not exists stripe_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references order_intents(id) on delete cascade,
  reference text not null,
  session_id text not null unique,
  payment_intent_id text,
  charge_id text,
  test boolean not null default false,
  -- What the order costs. Prices are always set in US dollars.
  amount_usd_cents integer not null check (amount_usd_cents > 0),
  -- What the buyer saw and paid, when Stripe showed a local currency.
  buyer_amount_minor bigint,
  buyer_currency text,
  status text not null default 'open' check (status in (
    'open', 'processing', 'paid', 'review', 'failed', 'expired', 'partially_refunded', 'refunded', 'disputed'
  )),
  method text,                      -- card, klarna, ideal, cashapp…
  card_brand text,
  card_country text,
  ip_country text,                  -- where the buyer was when payment started
  shipping jsonb,                   -- name and address entered on Stripe
  refunded_usd_cents integer not null default 0,
  refund_reason text,
  note text,                        -- anything the team should look at
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists stripe_payments_reference_idx on stripe_payments (reference, created_at desc);
create index if not exists stripe_payments_intent_idx on stripe_payments (payment_intent_id);
create index if not exists stripe_payments_status_idx on stripe_payments (status, created_at desc);
alter table stripe_payments enable row level security;

-- ---------------------------------------------------------------- Catalog
-- Which site configuration is which Stripe product, separately for test and live.
create table if not exists stripe_catalog (
  variant_id text not null,
  test boolean not null,
  product_id text not null,
  price_id text,
  price_usd_cents integer not null,
  -- Fingerprint of what was sent, so a second sync only touches what changed.
  content_hash text not null,
  active boolean not null default true,
  synced_at timestamptz not null default now(),
  primary key (variant_id, test)
);
alter table stripe_catalog enable row level security;

-- ---------------------------------------------------------------- Webhook
-- The signing secret Stripe returns when Admin → Payments connects the webhook.
create table if not exists stripe_webhooks (
  test boolean primary key,
  endpoint_id text not null,
  url text not null,
  secret text not null,
  created_at timestamptz not null default now()
);
alter table stripe_webhooks enable row level security;

-- Only the server reads these tables. The two roles exist on Supabase, not in local test databases.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') and exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on stripe_payments, stripe_catalog, stripe_webhooks from anon, authenticated;
  end if;
end $$;

-- ---------------------------------------------------------------- Import duty
-- MAHANDI now pays import duty on every order, so nothing is quoted later.
update countries set customs_note = 'Delivered via DHL Express from Mombasa within 24 hours. We pay import duty and clearance, so there is nothing to pay on delivery.' where code = 'UG';
update countries set customs_note = 'Delivery within 24 hours. We pay import duty and clearance, so there is nothing to pay on delivery.' where code in ('RW', 'ZM', 'MW', 'TZ');
update countries set customs_note = 'USD is used at checkout. ZiG is shown as an indicative reference only. Delivery within 24 hours, with import duty and clearance paid by us.' where code = 'ZW';
update countries set customs_note = 'Worldwide delivery with import duty and clearance paid by us. The price you see is the price you pay.' where code = 'US';
