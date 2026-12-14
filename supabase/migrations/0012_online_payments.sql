-- 0012 — Online payments for buyers in the US and Europe:
-- USDC on Base (via Privy) and card checkout (via Paystack), a log of every
-- payment attempt and failure, and admin test payments.
-- All three tables are written by the server only. Safe to run more than once.

-- ---------------------------------------------------------------- USDC
create table if not exists usdc_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references order_intents(id) on delete cascade,
  reference text not null unique,
  -- sha256 of the secret the buyer's browser received when the order was created.
  token_hash text not null,
  network text not null default 'base' check (network in ('base', 'base-sepolia')),
  test boolean not null default false,
  expected_units numeric(30, 0) not null,
  receiving_address text not null,
  payer_address text,
  payer_registered_at timestamptz,
  -- One blockchain transaction can only ever pay one order.
  tx_hash text unique,
  paid_units numeric(30, 0),
  block_number bigint,
  status text not null default 'awaiting' check (status in ('awaiting', 'submitted', 'confirmed')),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table usdc_payments add column if not exists network text not null default 'base';
alter table usdc_payments add column if not exists test boolean not null default false;
create index if not exists usdc_payments_status_idx on usdc_payments (status, created_at desc);
alter table usdc_payments enable row level security;

-- ---------------------------------------------------------------- Cards
create table if not exists card_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references order_intents(id) on delete cascade,
  reference text not null,
  -- Paystack's transaction reference (one per attempt).
  provider_reference text not null unique,
  test boolean not null default false,
  amount_minor bigint not null,
  currency text not null,
  status text not null default 'initialized' check (status in ('initialized', 'success', 'failed', 'abandoned')),
  gateway_response text,
  channel text,
  card_brand text,
  card_country text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists card_payments_reference_idx on card_payments (reference, created_at desc);
alter table card_payments enable row level security;

-- ---------------------------------------------------------------- Attempts and failures
create table if not exists payment_events (
  id uuid primary key default gen_random_uuid(),
  reference text not null,
  method text not null,            -- usdc | card
  stage text not null,             -- e.g. topup, send, verify, card-init, card-verify
  outcome text not null check (outcome in ('started', 'succeeded', 'failed', 'cancelled')),
  provider text,                   -- stripe, coinbase, moonpay, paystack, wallet
  payment_method text,             -- APPLE_PAY, GOOGLE_PAY, CREDIT_DEBIT_CARD, BANK, card
  reason text,
  test boolean not null default false,
  country text,
  created_at timestamptz not null default now()
);
create index if not exists payment_events_created_idx on payment_events (created_at desc);
create index if not exists payment_events_reference_idx on payment_events (reference, created_at desc);
alter table payment_events enable row level security;
