import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const cache = new Map();

function loadTs(relative) {
  if (cache.has(relative)) return cache.get(relative).exports;
  const full = path.join(ROOT, relative);
  const source = fs.readFileSync(full, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  const mod = { exports: {} };
  cache.set(relative, mod);
  const evaluate = new Function("exports", "require", "module", "__filename", "__dirname", output);
  evaluate(
    mod.exports,
    (specifier) => {
      if (specifier.startsWith(".")) {
        const target = path.relative(ROOT, path.resolve(path.dirname(full), `${specifier}.ts`));
        return loadTs(target);
      }
      return require(specifier);
    },
    mod,
    full,
    path.dirname(full)
  );
  return mod.exports;
}

export function loadSeeds() {
  const apple = loadTs("src/lib/data/apple.ts").APPLE_SEEDS;
  const samsung = loadTs("src/lib/data/samsung.ts").SAMSUNG_SEEDS;
  return [...apple, ...samsung].sort((a, b) => Date.parse(b.releaseDate) - Date.parse(a.releaseDate));
}

/** Retailer spellings that differ from the official finish name. */
const COLOR_QUERY_OVERRIDES = {
  "(PRODUCT)RED": "Product Red",
  "Space Gray": "Space Grey",
  "Titanium Silver Blue": "Titanium Silverblue"
};

export function colorSlug(color) {
  return color
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** File-name prefix image_search gives a result (slug of the query, max 38 chars). */
export function searchPrefix(query) {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 38);
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * One image_search query per device finish.
 *
 * image_search names each saved file after the first 40 characters of the query,
 * so every query is built to be unique inside that window (colour, model and
 * storage all appear before character 40) — otherwise two colours would silently
 * overwrite each other's file.
 */
export function buildImagePlan() {
  const plan = [];
  for (const seed of loadSeeds()) {
    const baseStorage = seed.storage[0].toLowerCase();
    for (const color of seed.colors) {
      const colorQuery = color.query ?? COLOR_QUERY_OVERRIDES[color.name] ?? color.name;
      let query;
      if (seed.brand === "Apple") {
        const model = slugify(seed.modelQuery ?? seed.name);
        query = `croma.com ${model}-${baseStorage}-${slugify(colorQuery)}`;
      } else {
        const model = seed.name.replace(/^Samsung Galaxy /, "").replace(/\+/g, " Plus").toLowerCase();
        query = `${colorQuery.toLowerCase()} ${model} ${baseStorage} croma`;
      }
      plan.push({
        key: `${seed.slug}/${colorSlug(color.name)}`,
        slug: seed.slug,
        color: color.name,
        query,
        prefix: searchPrefix(query)
      });
    }
  }
  return plan;
}
