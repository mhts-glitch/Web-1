-- 0012 — USDC checkout for buyers in the US and Europe.
-- One row per order paid in USDC on Base. Written by the server only.
-- Safe to run more than once.

create table if not exists usdc_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references order_intents(id) on delete cascade,
  reference text not null unique,
  -- sha256 of the secret the buyer's browser received when the order was created.
  token_hash text not null,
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

create index if not exists usdc_payments_status_idx on usdc_payments (status, created_at desc);

-- No policies: only the server (service role) can read or write.
alter table usdc_payments enable row level security;
