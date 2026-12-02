/**
 * Exports product variants from src/lib/data/catalog.ts into SQL.
 * Run: node scripts/export-catalog-sql.mjs > supabase/migrations/0004_variants.sql
 */
import { execSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const outDir = mkdtempSync(path.join(tmpdir(), "mahandi-catalog-"));
execSync(
  `npx tsc src/lib/data/catalog.ts --outDir ${outDir} --module commonjs --target es2020 --moduleResolution node --skipLibCheck --esModuleInterop`,
  { stdio: "inherit" }
);

const require = createRequire(import.meta.url);
const { CATALOG } = require(path.join(outDir, "data", "catalog.js"));

const escape = (value) => String(value).replace(/'/g, "''");

console.log("-- Variant seed generated from src/lib/data/catalog.ts");
console.log("-- Regenerate with: node scripts/export-catalog-sql.mjs > supabase/migrations/0004_variants.sql\n");

const rows = CATALOG.flatMap((product) =>
  product.variants.map(
    (variant) =>
      `  ('${escape(variant.id)}', '${escape(variant.productId)}', '${escape(variant.sku)}', '${escape(
        variant.storage
      )}', '${escape(variant.color)}', '${escape(variant.colorHex)}', '${variant.condition}', ${variant.priceUsdCents}, ${
        variant.stock
      })`
  )
);

console.log(
  "insert into product_variants (id, product_id, sku, storage, color, color_hex, condition, price_usd_cents, stock) values"
);
console.log(rows.join(",\n"));
console.log(`
on conflict (id) do update set
  price_usd_cents = excluded.price_usd_cents,
  stock = excluded.stock,
  color_hex = excluded.color_hex;
`);
