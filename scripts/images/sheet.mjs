import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../lib/seeds.mjs";

/**
 * Build labelled contact sheets so candidate renders can be reviewed by eye.
 * Usage: node scripts/images/sheet.mjs <outDir> <file...>
 */
const [outDir, ...files] = process.argv.slice(2);
const resolvedOut = path.resolve(ROOT, outDir);
fs.mkdirSync(resolvedOut, { recursive: true });

const perSheet = 30;
const columns = 6;
const cell = 300;

for (let start = 0; start < files.length; start += perSheet) {
  const slice = files.slice(start, start + perSheet);
  const args = ["-font", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"];
  for (const file of slice) {
    const label = path.basename(file).replace(/^site-croma-com-/, "").replace(/\.[a-z0-9]+$/i, "");
    args.push("-label", label, path.resolve(ROOT, file));
  }
  const rows = Math.ceil(slice.length / columns);
  args.push(
    "-tile",
    `${columns}x${rows}`,
    "-geometry",
    `${cell}x${cell}+6+6`,
    "-background",
    "#e4e4e7",
    "-fill",
    "#111827",
    "-pointsize",
    "13",
    path.join(resolvedOut, `sheet-${String(start / perSheet + 1).padStart(2, "0")}.png`)
  );
  execFileSync("montage", args, { stdio: ["ignore", "ignore", "inherit"] });
  console.log(path.join(outDir, `sheet-${String(start / perSheet + 1).padStart(2, "0")}.png`));
}
