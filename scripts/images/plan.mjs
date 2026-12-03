import fs from "node:fs";
import path from "node:path";
import { ROOT, buildImagePlan } from "../lib/seeds.mjs";

const plan = buildImagePlan();
const out = path.join(ROOT, ".cache", "image-plan.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(plan, null, 2));

const manifestPath = path.join(ROOT, ".cache", "image-manifest.json");
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : {};

console.log(`products=${new Set(plan.map((item) => item.slug)).size} colors=${plan.length} chosen=${Object.keys(manifest).length}`);
for (const item of plan) {
  const mark = manifest[item.key] ? "*" : " ";
  console.log(`${mark} ${item.key}\t${item.query}`);
}
