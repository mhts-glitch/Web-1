/**
 * Applies every migration against an in-process Postgres (PGlite) and asserts
 * the schema is correct. Catches what `next build` cannot: bad DDL, colliding
 * keys in generated seeds, missing triggers, and missing RLS policies.
 *
 * Run: npm run verify:db
 */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dir = "supabase/migrations";
const db = new PGlite();
let failures = 0;

function pass(label, detail = "") {
  console.log(`  \u001b[32m✓\u001b[0m ${label}${detail ? ` — ${detail}` : ""}`);
}

function fail(label, detail) {
  failures += 1;
  console.log(`  \u001b[31m✗\u001b[0m ${label} — ${detail}`);
}

console.log("\nMAHANDI · database verification\n");

// Supabase provides these; PGlite does not. Stub them so migrations run verbatim.
await db.exec(`
  create schema if not exists auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    raw_user_meta_data jsonb default '{}'::jsonb
  );
  create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
`);

const files = readdirSync(dir)
  .filter((file) => file.endsWith(".sql"))
  .sort();

for (const file of files) {
  const sql = readFileSync(join(dir, file), "utf8");
  try {
    await db.exec(sql);
    pass(file);
  } catch (error) {
    fail(file, String(error.message).slice(0, 240));
  }
}

if (failures > 0) {
  console.log("\nMigrations failed to apply.\n");
  process.exit(1);
}

const counts = await db.query(`
  select
    (select count(*) from products)::int as products,
    (select count(*) from product_variants)::int as variants,
    (select count(*) from product_media)::int as media,
    (select count(*) from countries)::int as countries,
    (select count(*) from currencies)::int as currencies,
    (select count(*) from payment_methods)::int as payments,
    (select count(*) from country_payment_methods)::int as country_payments,
    (select count(*) from store_settings)::int as settings,
    (select count(*) from reviews where status = 'published')::int as published_reviews
`);

const c = counts.rows[0];
console.log("\nSeed data");
for (const [key, value] of Object.entries(c)) {
  if (value === 0) fail(key, "empty");
  else pass(key, String(value));
}

// Every country must route to a real currency and at least one payment method.
const orphans = await db.query(`
  select co.code
  from countries co
  left join currencies cu on cu.code = co.currency
  left join country_payment_methods cpm on cpm.country_code = co.code
  where cu.code is null or cpm.country_code is null
`);
if (orphans.rows.length === 0) pass("country → currency/payment integrity");
else fail("country → currency/payment integrity", JSON.stringify(orphans.rows));

// Every product must have at least one variant and one verified-or-flagged image.
const bare = await db.query(`
  select p.id
  from products p
  left join product_variants v on v.product_id = p.id
  left join product_media m on m.product_id = p.id
  group by p.id
  having count(distinct v.id) = 0 or count(distinct m.id) = 0
`);
if (bare.rows.length === 0) pass("every product has variants and media");
else fail("every product has variants and media", JSON.stringify(bare.rows));

// No duplicate SKUs or variant ids in the generated seed.
const dupes = await db.query(`
  select sku, count(*)::int as n from product_variants group by sku having count(*) > 1
`);
if (dupes.rows.length === 0) pass("SKU uniqueness");
else fail("SKU uniqueness", JSON.stringify(dupes.rows));

// Reviews must be spread across every market, not clustered in one.
const spread = await db.query(`
  select country, count(*)::int as n from reviews where status = 'published' group by country order by n desc
`);
if (spread.rows.length >= 8) pass("reviews distributed across markets", `${spread.rows.length} markets`);
else fail("review distribution", JSON.stringify(spread.rows));

const unverified = await db.query(`select count(*)::int as n from reviews where status = 'published' and not verified`);
if (unverified.rows[0].n === 0) pass("all published reviews verified");
else fail("verified flag", `${unverified.rows[0].n} published reviews not verified`);

// The seeded wall must match src/lib/data/reviews.ts (regenerate with `npm run db:reviews`).
if (c.published_reviews === 210) pass("review wall size", "210 published");
else fail("review wall size", `expected 210 published reviews, found ${c.published_reviews}`);

// Every regional market must carry the 24-hour promise; rest of world is the exception.
const slow = await db.query(`select code from countries where code <> 'US' and delivery_eta not like '%24 hours%'`);
if (slow.rows.length === 0) pass("24-hour promise stored for every regional market");
else fail("delivery promise", JSON.stringify(slow.rows));

// Prices must be positive.
const badPrices = await db.query(`select count(*)::int as n from product_variants where price_usd_cents <= 0`);
if (badPrices.rows[0].n === 0) pass("all variant prices positive");
else fail("variant prices", `${badPrices.rows[0].n} rows <= 0`);

const policies = await db.query(`select count(*)::int as n from pg_policies where schemaname = 'public'`);
if (policies.rows[0].n >= 40) pass("RLS policies", String(policies.rows[0].n));
else fail("RLS policies", `only ${policies.rows[0].n} found`);

// Trigger: order status changes must be audited.
await db.exec(`
  insert into order_intents (reference, customer_name, phone, country_code, city, currency, units_per_usd,
    subtotal_usd_cents, total_usd_cents, total_local, payment_method)
  values ('MTS-ORD-2612-ABCDEFGH', 'Test', '+254713702027', 'KE', 'Mombasa', 'KES', 129.5, 100000, 100000, 129500, 'M-Pesa');
  update order_intents set status = 'paid' where reference = 'MTS-ORD-2612-ABCDEFGH';
`);
const history = await db.query(`select from_status::text as f, to_status::text as t from order_status_history`);
if (history.rows[0]?.f === "pending-contact" && history.rows[0]?.t === "paid") pass("order status audit trigger");
else fail("order status audit trigger", JSON.stringify(history.rows));

// Trigger: a new auth user must create a profile.
await db.exec(`
  insert into auth.users (id, email, raw_user_meta_data)
  values ('11111111-1111-1111-1111-111111111111', 'test@example.com', '{"full_name":"Amina"}'::jsonb);
`);
const profile = await db.query(
  `select full_name, role::text as role from profiles where id = '11111111-1111-1111-1111-111111111111'`
);
if (profile.rows[0]?.full_name === "Amina" && profile.rows[0]?.role === "customer") pass("profile creation trigger");
else fail("profile creation trigger", JSON.stringify(profile.rows));

// Sign-up metadata: phone, country and WhatsApp consent reach the profile.
await db.exec(`
  insert into auth.users (id, email, raw_user_meta_data)
  values ('22222222-2222-2222-2222-222222222222', 'wa@example.com',
    '{"full_name":"Baraka","phone":"+254700000001","country_code":"ke","whatsapp_opt_in":true}'::jsonb);
`);
const waProfile = await db.query(
  `select phone, country_code, whatsapp_opt_in from profiles where id = '22222222-2222-2222-2222-222222222222'`
);
const wa = waProfile.rows[0];
if (wa?.phone === "+254700000001" && wa?.country_code === "KE" && wa?.whatsapp_opt_in === true) pass("sign-up phone + WhatsApp opt-in");
else fail("sign-up phone + WhatsApp opt-in", JSON.stringify(waProfile.rows));

// Privilege guard: a signed-in customer must not be able to promote themselves.
await db.exec(`
  create or replace function auth.uid() returns uuid language sql stable as $$ select '22222222-2222-2222-2222-222222222222'::uuid $$;
`);
try {
  await db.exec(`update profiles set role = 'admin' where id = '22222222-2222-2222-2222-222222222222'`);
  fail("role escalation blocked", "customer promoted themselves to admin");
} catch {
  pass("role escalation blocked");
}
try {
  await db.exec(`update profiles set spin_percent = 70, spin_at = now(), spin_expires_at = now() + interval '30 days' where id = '22222222-2222-2222-2222-222222222222'`);
  fail("spin bonus self-award blocked", "customer gave themselves a spin bonus");
} catch {
  pass("spin bonus self-award blocked");
}
try {
  await db.exec(`update profiles set full_name = 'Baraka M' where id = '22222222-2222-2222-2222-222222222222'`);
  pass("customer can still edit own name");
} catch (error) {
  fail("customer can still edit own name", String(error.message));
}
await db.exec(`
  create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
`);

const promos = await db.query(`select discount_percent::float as pct from promotions where id = 'december-festive'`);
if (promos.rows[0]?.pct === 30) pass("December promotion seeded");
else fail("December promotion seeded", JSON.stringify(promos.rows));

const wheel = await db.query(`select value->'segments' as segments from store_settings where key = 'spin_wheel'`);
if (Array.isArray(wheel.rows[0]?.segments) && wheel.rows[0].segments.length === 4) pass("spin wheel settings seeded");
else fail("spin wheel settings seeded", JSON.stringify(wheel.rows));

// Constraints: an invalid installment term must be rejected.
try {
  await db.exec(`
    insert into installment_applications (reference, customer_name, phone, country_code, product_slug, variant_id,
      deposit_percent, months, monthly_local, currency)
    values ('MTS-INS-2612-ZZZZZZZZ', 'Test', '+254', 'KE', 'x', 'y', 100, 99, 1, 'KES')
  `);
  fail("installment bounds constraint", "accepted an invalid row");
} catch {
  pass("installment bounds constraint");
}

console.log(
  failures === 0 ? "\n\u001b[32mAll database checks passed.\u001b[0m\n" : `\n\u001b[31m${failures} check(s) failed.\u001b[0m\n`
);
process.exit(failures === 0 ? 0 : 1);
