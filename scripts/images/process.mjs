// Turns the reviewed source picks in .cache/image-manifest.json into the
// transparent 4:5 studio files the storefront serves from
// public/images/products/<slug>/<colour>.webp.
//
// Pipeline per finish:
//   1. decode + normalise orientation, cap the working size at 1600 px
//   2. flood-fill the studio backdrop away from the image border, stopping at
//      edges so light devices on light backdrops keep their outline
//   3. feather the remaining rim so no pale halo shows on the dark storefront
//   4. trim to the device, then fit it on a transparent 1000×1250 canvas
//
// Usage:
//   node scripts/images/process.mjs                 process every finish
//   node scripts/images/process.mjs --only slug/…   process matching keys
//   node scripts/images/process.mjs --report         list sources and sizes only
import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

const ROOT = process.cwd();
const MANIFEST = join(ROOT, ".cache/image-manifest.json");
const OUT_DIR = join(ROOT, "public/images/products");
const REPORT = join(ROOT, ".cache/image-process-report.json");

const WIDTH = 1000;
const HEIGHT = 1250;
const PAD = 0.055;
const WORK_MAX = 1600;

// Background model. Distances are plain RGB Euclidean distances.
const NEAR = 10; // clearly the backdrop
const NEAR_GRADIENT = 26;
const MATCH = 30; // backdrop, allowing for compression noise
const MATCH_GRADIENT = 11;
const STEP = 8; // smooth gradient: neighbour must be this close to the current pixel
const STEP_FAR = 85; // …and still roughly backdrop-coloured
const RIM = 62; // rim pixels this close to the backdrop fade out
const RIM_GRADIENT = 22;

// Per-finish corrections for sources that need a tighter backdrop model or a
// morphological opening to drop stray rules in the backdrop.
const OVERRIDES = existsSync(join(ROOT, ".cache/image-overrides.json"))
  ? JSON.parse(await readFile(join(ROOT, ".cache/image-overrides.json"), "utf8"))
  : {};

const args = process.argv.slice(2);
const reportOnly = args.includes("--report");
const onlyIndex = args.indexOf("--only");
const only = onlyIndex >= 0 ? args[onlyIndex + 1] : null;

function dist(a, b) {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function seedColours(data, width, height) {
  const at = (x, y) => {
    const i = (y * width + x) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  };
  const corners = [at(1, 1), at(width - 2, 1), at(1, height - 2), at(width - 2, height - 2)];
  const seeds = [corners[0]];
  for (const colour of corners.slice(1)) {
    if (Math.min(...seeds.map((seed) => dist(seed, colour))) > 6) seeds.push(colour);
  }
  // Edge midpoints only count when they agree with a corner, so a device that
  // touches the frame is never mistaken for the backdrop.
  const mids = [at(width >> 1, 1), at(width >> 1, height - 2), at(1, height >> 1), at(width - 2, height >> 1)];
  for (const colour of mids) {
    if (Math.min(...seeds.map((seed) => dist(seed, colour))) <= 40) seeds.push(colour);
  }
  return seeds;
}

function removeBackdrop(data, width, height, tuning = {}) {
  const near = tuning.near ?? NEAR;
  const nearGradient = tuning.nearGradient ?? NEAR_GRADIENT;
  const match = tuning.match ?? MATCH;
  const matchGradient = tuning.matchGradient ?? MATCH_GRADIENT;
  const step = tuning.step ?? STEP;
  const stepFar = tuning.stepFar ?? STEP_FAR;
  const rim = tuning.rim ?? RIM;
  const rimGradient = tuning.rimGradient ?? RIM_GRADIENT;
  const seeds = seedColours(data, width, height);
  const seedDist = new Uint8Array(width * height);
  for (let p = 0, i = 0; p < seedDist.length; p += 1, i += 4) {
    let best = 1e9;
    for (const seed of seeds) {
      const value = dist([data[i], data[i + 1], data[i + 2]], seed);
      if (value < best) best = value;
    }
    seedDist[p] = Math.min(255, Math.round(best));
  }

  // Forward-difference gradient: high on outlines, low on flat backdrop.
  const gradient = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = y * width + x;
      const i = p * 4;
      let g = 0;
      if (x + 1 < width) {
        g = Math.max(g, Math.abs(data[i] - data[i + 4]), Math.abs(data[i + 1] - data[i + 5]), Math.abs(data[i + 2] - data[i + 6]));
      }
      if (y + 1 < height) {
        const j = i + width * 4;
        g = Math.max(g, Math.abs(data[i] - data[j]), Math.abs(data[i + 1] - data[j + 1]), Math.abs(data[i + 2] - data[j + 2]));
      }
      gradient[p] = Math.min(255, g);
    }
  }

  const clear = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const backdrop = (p, from) => {
    const d = seedDist[p];
    const g = gradient[p];
    if (d <= near) return g <= nearGradient;
    if (d <= match) return g <= matchGradient;
    if (from >= 0 && d <= stepFar && g <= matchGradient) {
      const i = p * 4;
      const j = from * 4;
      const hop = dist([data[i], data[i + 1], data[i + 2]], [data[j], data[j + 1], data[j + 2]]);
      return hop <= step;
    }
    return false;
  };

  const push = (p) => {
    if (clear[p]) return;
    if (!backdrop(p, -1)) return;
    clear[p] = 1;
    queue[tail++] = p;
  };

  for (let x = 0; x < width; x += 1) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    push(y * width);
    push(y * width + width - 1);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % width;
    const y = (p - x) / width;
    const visit = (n) => {
      if (clear[n]) return;
      if (!backdrop(n, p)) return;
      clear[n] = 1;
      queue[tail++] = n;
    };
    if (x > 0) visit(p - 1);
    if (x + 1 < width) visit(p + 1);
    if (y > 0) visit(p - width);
    if (y + 1 < height) visit(p + width);
  }

  let removed = 0;
  for (let p = 0; p < clear.length; p += 1) {
    if (clear[p]) {
      data[p * 4 + 3] = 0;
      removed += 1;
    }
  }

  // Feather the rim: pixels that touch the cleared area and are still close to
  // the backdrop colour are antialiasing, so fade them instead of leaving a halo.
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = y * width + x;
      if (clear[p]) continue;
      const touches =
        (x > 0 && clear[p - 1]) ||
        (x + 1 < width && clear[p + 1]) ||
        (y > 0 && clear[p - width]) ||
        (y + 1 < height && clear[p + width]);
      if (!touches) continue;
      const d = seedDist[p];
      if (d >= rim || gradient[p] > rimGradient) continue;
      const fade = Math.max(0, Math.min(1, (d - match) / (rim - match)));
      data[p * 4 + 3] = Math.round(255 * fade);
    }
  }

  return { removed: removed / clear.length, seeds: seeds.length, seedDist, clear };
}

/**
 * Clears backdrop-coloured leftovers that are still attached to the cleared
 * area (compression rules, faint shadows, stray specks). Only regions that
 * touch the cleared backdrop are considered, so a pale screen or a white
 * device body enclosed by its own frame is never touched; within those
 * regions, anything thinner than `radius` disappears while thick areas keep
 * their exact shape.
 */
function cleanBackdropColoured(data, width, height, radius, seedDist, clear) {
  const size = width * height;
  const like = new Uint8Array(size);
  for (let p = 0; p < size; p += 1) like[p] = !clear[p] && data[p * 4 + 3] > 24 && seedDist[p] <= RIM ? 1 : 0;

  const touches = (p) => {
    const x = p % width;
    const y = (p - x) / width;
    return (
      (x > 0 && clear[p - 1]) ||
      (x + 1 < width && clear[p + 1]) ||
      (y > 0 && clear[p - width]) ||
      (y + 1 < height && clear[p + width])
    );
  };

  const label = new Int32Array(size);
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;
  let next = 0;
  for (let p = 0; p < size; p += 1) {
    if (!like[p] || label[p] || !touches(p)) continue;
    next += 1;
    label[p] = next;
    queue[tail++] = p;
  }
  while (head < tail) {
    const p = queue[head++];
    const x = p % width;
    const y = (p - x) / width;
    const visit = (n) => {
      if (!like[n] || label[n]) return;
      label[n] = label[p];
      queue[tail++] = n;
    };
    if (x > 0) visit(p - 1);
    if (x + 1 < width) visit(p + 1);
    if (y > 0) visit(p - width);
    if (y + 1 < height) visit(p + width);
  }
  if (!next) return 0;

  // Core: labelled pixels whose whole neighbourhood belongs to the same region.
  const core = new Uint8Array(size);
  const scan = (p, accept) => {
    const x = p % width;
    const y = (p - x) / width;
    for (let dy = -radius; dy <= radius; dy += 1) {
      const yy = y + dy;
      if (yy < 0 || yy >= height) return false;
      for (let dx = -radius; dx <= radius; dx += 1) {
        const xx = x + dx;
        if (xx < 0 || xx >= width) return false;
        if (!accept(yy * width + xx)) return false;
      }
    }
    return true;
  };
  for (let i = 0; i < tail; i += 1) {
    const p = queue[i];
    if (scan(p, (q) => label[q] === label[p])) core[p] = 1;
  }

  // Anything in a labelled region that is not within `radius` of its core goes.
  let removed = 0;
  for (let i = 0; i < tail; i += 1) {
    const p = queue[i];
    if (core[p]) continue;
    if (scan(p, (q) => core[q] && label[q] === label[p])) continue;
    data[p * 4 + 3] = 0;
    removed += 1;
  }
  return removed;
}

function bounds(data, width, height) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

async function processOne(key, source) {
  const input = join(ROOT, source);
  const meta = await sharp(input).metadata();
  const { data, info } = await sharp(input)
    .rotate()
    .resize({ width: WORK_MAX, height: WORK_MAX, fit: "inside", withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const tuning = OVERRIDES[key] ?? {};
  const stats = removeBackdrop(data, info.width, info.height, tuning);
  if (tuning.open) cleanBackdropColoured(data, info.width, info.height, tuning.open, stats.seedDist, stats.clear);
  const box = bounds(data, info.width, info.height);
  if (!box) throw new Error(`nothing left after removing the backdrop: ${key}`);

  const innerW = Math.round(WIDTH * (1 - PAD * 2));
  const innerH = Math.round(HEIGHT * (1 - PAD * 2));
  const trimmed = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract(box)
    .resize(innerW, innerH, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({
      top: Math.round((HEIGHT - innerH) / 2),
      bottom: HEIGHT - innerH - Math.round((HEIGHT - innerH) / 2),
      left: Math.round((WIDTH - innerW) / 2),
      right: WIDTH - innerW - Math.round((WIDTH - innerW) / 2),
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    })
    .webp({ quality: 86, alphaQuality: 92, effort: 5 })
    .toBuffer();

  const out = join(OUT_DIR, `${key.replace("/", "/")}.webp`);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, trimmed);

  return {
    key,
    source,
    sourceWidth: meta.width ?? 0,
    sourceHeight: meta.height ?? 0,
    removed: Number(stats.removed.toFixed(3)),
    fill: Number(((box.width * box.height) / (info.width * info.height)).toFixed(3)),
    upscale: Number((Math.max(box.width / innerW, box.height / innerH)).toFixed(2)),
    bytes: trimmed.length
  };
}

const manifest = JSON.parse(await readFile(MANIFEST, "utf8"));
const keys = Object.keys(manifest)
  .sort()
  .filter((key) => !only || key.includes(only));

if (reportOnly) {
  for (const key of keys) {
    const meta = await sharp(join(ROOT, manifest[key])).metadata();
    console.log(`${key}\t${meta.width}x${meta.height}\t${manifest[key]}`);
  }
  process.exit(0);
}

const report = existsSync(REPORT) ? JSON.parse(await readFile(REPORT, "utf8")) : {};
let failed = 0;
for (const key of keys) {
  try {
    report[key] = await processOne(key, manifest[key]);
  } catch (error) {
    failed += 1;
    console.error(`FAILED ${key}: ${error instanceof Error ? error.message : error}`);
  }
}
await writeFile(REPORT, JSON.stringify(report, null, 1));
console.log(`processed ${keys.length - failed}/${keys.length} → ${OUT_DIR}`);
process.exit(failed ? 1 : 0);
