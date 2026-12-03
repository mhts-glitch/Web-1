// Renders one labelled contact sheet for an arbitrary list of candidate files.
// Each file is reduced to a tile first so a long list cannot exhaust ImageMagick's
// pixel cache. Tiles are numbered in argument order, which is also the reading order
// of the sheet (left to right, top to bottom).
//
// Usage: node scripts/images/candidates.mjs <out.png> <cell> <cols> <file...>
import { execFileSync } from "node:child_process";
import { basename, dirname, join } from "node:path";
import { existsSync, mkdirSync, rmSync } from "node:fs";

const [out, cellArg, colsArg, ...files] = process.argv.slice(2);
const cell = Number(cellArg) || 240;
const cols = Number(colsArg) || 6;
const FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
const BG = "#f1f5f9";

const missing = files.filter((file) => !existsSync(file));
if (missing.length > 0) {
  console.error(`Missing files:\n${missing.join("\n")}`);
  process.exit(1);
}

const tmp = join(dirname(out), `.tiles-${basename(out, ".png")}`);
mkdirSync(tmp, { recursive: true });
const tiles = files.map((file, index) => {
  const short = basename(file)
    .replace(/\.[^.]+$/, "")
    .replace(/^(croma-com|site-croma-com|shop-samsung-com|apple|samsung-galaxy)-/, "")
    .slice(-38);
  const label = `${index + 1} ${short}`;
  const tile = join(tmp, `tile-${String(index + 1).padStart(3, "0")}.png`);
  execFileSync("convert", [
    file,
    "-resize",
    `${cell}x${cell}`,
    "-background",
    BG,
    "-gravity",
    "center",
    "-extent",
    `${cell}x${cell}`,
    "-background",
    BG,
    "-gravity",
    "south",
    "-splice",
    "0x22",
    "-font",
    FONT,
    "-pointsize",
    "11",
    "-fill",
    "#0f172a",
    "-annotate",
    "+0+6",
    label,
    tile
  ]);
  return tile;
});

execFileSync("montage", [...tiles, "-tile", `${cols}x`, "-geometry", "+4+4", "-background", BG, out]);
rmSync(tmp, { recursive: true, force: true });
console.log(`${files.length} candidates -> ${out}`);
