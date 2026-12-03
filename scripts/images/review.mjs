// Renders labelled contact sheets from .cache/image-manifest.json so every chosen
// finish can be checked by eye before it is processed into the catalogue.
//
// Usage: node scripts/images/review.mjs [outDir] [onlyPrefix] [--new]
//   --new  render only finishes that are not yet listed in <outDir>/seen.json
//          (and record them), so later rounds only show what changed
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
const BG = "#f1f5f9";

const args = process.argv.slice(2);
const onlyNew = args.includes("--new");
const numeric = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 ? Number(args[index + 1]) : fallback;
};
const CELL = numeric("--cell", 300);
const COLS = numeric("--cols", 6);
const PER_SHEET = numeric("--per", 30);
const positional = args.filter((arg, index) => !arg.startsWith("--") && !["--cell", "--cols", "--per"].includes(args[index - 1]));
const outDir = path.resolve(positional[0] ?? ".cache/review");
const onlyPrefix = positional[1];
mkdirSync(outDir, { recursive: true });

const seenPath = path.join(outDir, "seen.json");
const seen = new Set(onlyNew && existsSync(seenPath) ? JSON.parse(readFileSync(seenPath, "utf8")) : []);

const manifest = JSON.parse(readFileSync(".cache/image-manifest.json", "utf8"));
const keys = Object.keys(manifest)
  .filter((key) => !onlyPrefix || key.startsWith(onlyPrefix))
  .filter((key) => !onlyNew || !seen.has(key))
  .sort();

/** A manifest value is a file path, a list of file paths, or { back, front }. */
function filesFor(entry) {
  if (typeof entry === "string") return [entry];
  if (Array.isArray(entry)) return entry;
  return [entry.back, entry.front].filter(Boolean);
}

const cells = [];
const missing = [];
for (const key of keys) {
  for (const file of filesFor(manifest[key])) {
    if (!existsSync(file)) {
      missing.push(`${key} -> ${file}`);
      continue;
    }
    const shortKey = key.replace(/^iphone-/, "ip-").replace(/^samsung-galaxy-/, "sam-");
    const shortFile = path.basename(file).replace(/\.[^.]+$/, "").slice(-30);
    cells.push({ file, label: `${shortKey}\n${shortFile}` });
  }
}

if (missing.length > 0) {
  console.error("Missing manifest files:\n" + missing.join("\n"));
  process.exit(1);
}

for (let start = 0, sheet = 1; start < cells.length; start += PER_SHEET, sheet += 1) {
  const chunk = cells.slice(start, start + PER_SHEET);
  const tiles = [];
  chunk.forEach(({ file, label }, index) => {
    const tile = path.join(outDir, `.tile-${sheet}-${index}.png`);
    execFileSync("convert", [
      file,
      "-resize",
      `${CELL}x${CELL}`,
      "-background",
      BG,
      "-gravity",
      "center",
      "-extent",
      `${CELL}x${CELL}`,
      "-background",
      BG,
      "-gravity",
      "south",
      "-splice",
      "0x44",
      "-font",
      FONT,
      "-pointsize",
      "12",
      "-fill",
      "#0f172a",
      "-annotate",
      "+0+16",
      label,
      tile
    ]);
    tiles.push(tile);
  });
  const out = path.join(outDir, `review-${String(sheet).padStart(2, "0")}.png`);
  execFileSync("montage", [...tiles, "-tile", `${COLS}x`, "-geometry", "+4+4", "-background", BG, out]);
  for (const tile of tiles) rmSync(tile);
  console.log(`${chunk.length} images -> ${out}`);
}
if (onlyNew) {
  writeFileSync(seenPath, JSON.stringify([...new Set([...seen, ...keys])].sort(), null, 1));
}
console.log(`${cells.length} images from ${keys.length} finishes`);
