// Contact sheets for the processed studio files, composited on the dark
// storefront colour so leftover backdrop, halos and holes are obvious.
//
// Usage: node scripts/images/sheet-processed.mjs <outDir> [per] [cols]
import sharp from "sharp";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const OUT_DIR = join(ROOT, "public/images/products");
const [outDirArg, perArg, colsArg] = process.argv.slice(2);
const outDir = join(ROOT, outDirArg ?? ".cache/processed");
const per = Number(perArg) || 40;
const cols = Number(colsArg) || 8;
const TILE_W = 220;
const TILE_H = 275;
const LABEL_H = 20;
const GAP = 4;
const BG = "#0b0b0d";
const PANEL = "#141416";

const manifest = JSON.parse(await readFile(join(ROOT, ".cache/image-manifest.json"), "utf8"));
const keys = Object.keys(manifest).sort();
await mkdir(outDir, { recursive: true });
const tmp = join(outDir, ".tiles");
await mkdir(tmp, { recursive: true });

const escape = (value) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function tile(key, index) {
  const file = join(OUT_DIR, `${key}.webp`);
  const label = key.split("/")[1] ?? key;
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE_W}" height="${LABEL_H}">
      <rect width="100%" height="100%" fill="${PANEL}"/>
      <text x="6" y="14" font-family="DejaVu Sans" font-size="10.5" fill="#e5e7eb">${index + 1} ${escape(label)}</text>
    </svg>`
  );
  const product = await sharp(file).resize(TILE_W - 8, TILE_H - 8, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  return sharp({
    create: { width: TILE_W, height: TILE_H + LABEL_H, channels: 4, background: BG }
  })
    .composite([
      { input: product, left: 4, top: 4 },
      { input: svg, left: 0, top: TILE_H }
    ])
    .png()
    .toBuffer();
}

let sheet = 0;
for (let start = 0; start < keys.length; start += per) {
  const slice = keys.slice(start, start + per);
  const tiles = [];
  for (let i = 0; i < slice.length; i += 1) {
    const file = join(OUT_DIR, `${slice[i]}.webp`);
    if (!existsSync(file)) continue;
    tiles.push(await tile(slice[i], start + i));
  }
  const rows = Math.ceil(tiles.length / cols);
  const width = cols * (TILE_W + GAP) + GAP;
  const height = rows * (TILE_H + LABEL_H + GAP) + GAP;
  const composites = tiles.map((input, i) => ({
    input,
    left: GAP + (i % cols) * (TILE_W + GAP),
    top: GAP + Math.floor(i / cols) * (TILE_H + LABEL_H + GAP)
  }));
  sheet += 1;
  const out = join(outDir, `processed-${String(sheet).padStart(2, "0")}.png`);
  await sharp({ create: { width, height, channels: 4, background: BG } })
    .composite(composites)
    .png()
    .toFile(out);
  console.log(`${tiles.length} images -> ${out}  (${slice[0]} … ${slice[slice.length - 1]})`);
}
await rm(tmp, { recursive: true, force: true });
await writeFile(join(outDir, "keys.json"), JSON.stringify(keys, null, 1));
