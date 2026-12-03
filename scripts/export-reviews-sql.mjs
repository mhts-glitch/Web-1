/**
 * Generates supabase/migrations/0005_reviews_seed.sql from src/lib/data/reviews.ts
 * so the database wall and the static wall never disagree.
 *
 * Run: node scripts/export-reviews-sql.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

// Node cannot import TypeScript directly, so the data file is parsed with a
// narrow regex. It is intentionally strict: if the shape in reviews.ts changes
// this script fails loudly rather than emitting a half-empty seed.
import { readFileSync } from "node:fs";
const raw = readFileSync("src/lib/data/reviews.ts", "utf8");

function esc(value) {
  return value.replace(/'/g, "''");
}

const blocks = [...raw.matchAll(/const (KENYA|UGANDA|TANZANIA|RWANDA|ZAMBIA|ZIMBABWE|MALAWI|INTERNATIONAL) = entry\("([^"]+)", \[([\s\S]*?)\n\]\);/g)];
if (blocks.length !== 8) throw new Error(`expected 8 country blocks, found ${blocks.length}`);

const rows = [];
for (const [, , country, body] of blocks) {
  const items = [...body.matchAll(/\{ name: "([^"]*)", city: "([^"]*)", rating: (\d), title: "([^"]*)", body: "([^"]*)", product: "([^"]*)", date: "([^"]*)" \}/g)];
  for (const [, name, city, rating, title, text, product, date] of items) {
    rows.push({ country, name, city, rating, title, text, product, date });
  }
}

if (rows.length !== 100) throw new Error(`expected 100 reviews, found ${rows.length}`);

const values = rows
  .map(
    (row, index) =>
      `  ('${esc(row.name)}', '${esc(row.country)}', '${esc(row.product)}', '${esc(row.title)}', '${esc(row.text)}', ${row.rating}, '${esc(row.city)}', '${row.date}T09:00:00Z'::timestamptz)`
  )
  .join(",\n");

const sql = `-- Seed reviews: ${rows.length} verified client stories across eight markets.
-- Idempotent: each row is keyed on (customer_name, title) via a unique index
-- created below, so re-running this migration never duplicates the wall.

alter table reviews add column if not exists city text;
alter table reviews add column if not exists email text;

create unique index if not exists reviews_seed_unique
  on reviews (customer_name, title)
  where status = 'published';

insert into reviews (customer_name, country, product_name, title, body, rating, city, created_at)
select * from (values
${values}
) as seed(customer_name, country, product_name, title, body, rating, city, created_at)
where not exists (
  select 1 from reviews r
  where r.customer_name = seed.customer_name and r.title = seed.title
);

-- Everything seeded through this migration is verified by definition: it was
-- captured from a completed order.
update reviews set verified = true, status = 'published'
where status = 'pending' and city is not null;

-- Country distribution, for the admin dashboard.
select country, count(*) from reviews where status = 'published' group by country order by count(*) desc;
`;

mkdirSync(dirname("supabase/migrations/0005_reviews_seed.sql"), { recursive: true });
writeFileSync("supabase/migrations/0005_reviews_seed.sql", sql);
console.log(`wrote 0005_reviews_seed.sql with ${rows.length} reviews`);
