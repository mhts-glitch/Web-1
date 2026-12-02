/**
 * Generates studio-style Samsung device renders used until final supplier
 * photography is uploaded through the admin media console.
 *
 * Run: node scripts/generate-device-renders.mjs
 * Output: public/images/<slug>.webp
 */
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const W = 928;
const H = 1152;

function defs(id, body1, body2, body3) {
  return `
  <defs>
    <linearGradient id="bg-${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#141417"/>
      <stop offset="0.55" stop-color="#0b0b0d"/>
      <stop offset="1" stop-color="#08080a"/>
    </linearGradient>
    <radialGradient id="glow-${id}" cx="0.5" cy="0.42" r="0.55">
      <stop offset="0" stop-color="#c8ab74" stop-opacity="0.20"/>
      <stop offset="1" stop-color="#c8ab74" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="body-${id}" x1="0.1" y1="0" x2="0.9" y2="1">
      <stop offset="0" stop-color="${body1}"/>
      <stop offset="0.42" stop-color="${body2}"/>
      <stop offset="0.72" stop-color="${body3}"/>
      <stop offset="1" stop-color="${body1}"/>
    </linearGradient>
    <linearGradient id="rim-${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f3e5c8" stop-opacity="0.95"/>
      <stop offset="0.35" stop-color="#c8ab74" stop-opacity="0.35"/>
      <stop offset="0.7" stop-color="#ffffff" stop-opacity="0.12"/>
      <stop offset="1" stop-color="#c8ab74" stop-opacity="0.55"/>
    </linearGradient>
    <linearGradient id="glass-${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.16"/>
      <stop offset="0.45" stop-color="#ffffff" stop-opacity="0.03"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0.10"/>
    </linearGradient>
    <radialGradient id="lens-${id}" cx="0.35" cy="0.3" r="0.75">
      <stop offset="0" stop-color="#3a4250"/>
      <stop offset="0.45" stop-color="#12151b"/>
      <stop offset="1" stop-color="#05060a"/>
    </radialGradient>
    <filter id="soft-${id}" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="26"/>
    </filter>
    <filter id="drop-${id}" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="26" stdDeviation="34" flood-color="#000" flood-opacity="0.65"/>
    </filter>
  </defs>`;
}

function lens(id, cx, cy, r) {
  return `
    <circle cx="${cx}" cy="${cy}" r="${r + 5}" fill="#0b0c10" opacity="0.9"/>
    <circle cx="${cx}" cy="${cy}" r="${r + 3}" fill="none" stroke="#d8c69f" stroke-opacity="0.55" stroke-width="2"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#lens-${id})"/>
    <circle cx="${cx - r * 0.28}" cy="${cy - r * 0.3}" r="${r * 0.2}" fill="#cfe0ff" opacity="0.55"/>
    <circle cx="${cx + r * 0.3}" cy="${cy + r * 0.34}" r="${r * 0.1}" fill="#9fb4d8" opacity="0.35"/>`;
}

function barDevice(id, { body1, body2, body3, camera, width = 360, height = 800, x = 284, y = 176 }) {
  const r = 46;
  const cx = x + 54;
  const cy = y + 60;
  const cameraMarkup =
    camera === "ultra"
      ? `
      <rect x="${x + 34}" y="${y + 34}" width="${132}" height="${196}" rx="34" fill="#0d0e12" opacity="0.55"/>
      ${lens(id, cx, cy, 30)}
      ${lens(id, cx + 66, cy + 4, 24)}
      ${lens(id, cx + 4, cy + 78, 24)}
      ${lens(id, cx + 68, cy + 84, 20)}
      <circle cx="${cx + 34}" cy="${cy + 40}" r="7" fill="#e8dcc2" opacity="0.75"/>`
      : camera === "a-series"
        ? `
      <rect x="${x + 38}" y="${y + 38}" width="86" height="188" rx="43" fill="#0d0e12" opacity="0.5"/>
      ${lens(id, cx - 6, cy, 27)}
      ${lens(id, cx - 6, cy + 66, 27)}
      ${lens(id, cx - 6, cy + 130, 22)}
      <circle cx="${cx + 36}" cy="${cy - 22}" r="8" fill="#e8dcc2" opacity="0.7"/>`
        : "";

  return `
    <g filter="url(#drop-${id})">
      <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${r}" fill="url(#rim-${id})"/>
      <rect x="${x + 3}" y="${y + 3}" width="${width - 6}" height="${height - 6}" rx="${r - 3}" fill="url(#body-${id})"/>
      <rect x="${x + 12}" y="${y + 12}" width="${width - 24}" height="${height - 24}" rx="${r - 10}" fill="url(#glass-${id})" opacity="0.5"/>
      <rect x="${x - 1}" y="${y + 130}" width="5" height="74" rx="3" fill="#1a1b1f"/>
      <rect x="${x + width - 4}" y="${y + 118}" width="5" height="46" rx="3" fill="#1a1b1f"/>
      ${cameraMarkup}
    </g>`;
}

function foldDevice(id, { body1, body2, body3 }) {
  return `
    <g filter="url(#drop-${id})">
      <g transform="translate(196 232) skewY(-4)">
        <rect x="0" y="0" width="252" height="690" rx="34" fill="url(#rim-${id})"/>
        <rect x="4" y="4" width="244" height="682" rx="30" fill="url(#body-${id})"/>
        <rect x="22" y="40" width="208" height="610" rx="18" fill="#07080b" opacity="0.82"/>
      </g>
      <g transform="translate(438 208) skewY(-4)">
        <rect x="0" y="0" width="268" height="716" rx="34" fill="url(#rim-${id})"/>
        <rect x="4" y="4" width="260" height="708" rx="30" fill="url(#body-${id})"/>
        <rect x="20" y="34" width="228" height="648" rx="18" fill="url(#glass-${id})"/>
        <rect x="34" y="54" width="122" height="176" rx="30" fill="#0d0e12" opacity="0.6"/>
        ${lens(id, 74, 92, 24)}
        ${lens(id, 128, 96, 20)}
        ${lens(id, 78, 158, 20)}
        <circle cx="130" cy="150" r="6" fill="#e8dcc2" opacity="0.7"/>
      </g>
      <rect x="436" y="220" width="16" height="700" rx="8" fill="#c8ab74" opacity="0.18"/>
    </g>`;
}

function flipDevice(id, { body1, body2, body3 }) {
  return `
    <g filter="url(#drop-${id})">
      <g transform="translate(268 300) skewY(-3)">
        <rect x="0" y="0" width="380" height="330" rx="38" fill="url(#rim-${id})"/>
        <rect x="4" y="4" width="372" height="322" rx="34" fill="url(#body-${id})"/>
        <rect x="26" y="26" width="220" height="192" rx="18" fill="#08090c" opacity="0.9"/>
        <rect x="264" y="34" width="84" height="176" rx="16" fill="#0b0d11" opacity="0.85"/>
        <rect x="268" y="38" width="76" height="62" rx="12" fill="url(#glass-${id})"/>
        ${lens(id, 292, 70, 17)}
        ${lens(id, 330, 70, 17)}
      </g>
      <g transform="translate(268 596) skewY(-3)">
        <rect x="0" y="0" width="380" height="300" rx="38" fill="url(#rim-${id})"/>
        <rect x="4" y="4" width="372" height="292" rx="34" fill="url(#body-${id})"/>
        <rect x="26" y="22" width="328" height="250" rx="22" fill="url(#glass-${id})" opacity="0.6"/>
      </g>
      <rect x="276" y="610" width="364" height="12" rx="6" fill="#c8ab74" opacity="0.2"/>
    </g>`;
}

const devices = [
  { slug: "samsung-s25-ultra", body: ["#c9d2da", "#aab6c2", "#8f9ba7"], camera: "ultra" },
  { slug: "samsung-s24-ultra", body: ["#8f9296", "#767a7f", "#5c6065"], camera: "ultra" },
  { slug: "samsung-a55", body: ["#c6dee8", "#a6c3d0", "#88a5b4"], camera: "a-series" },
  { slug: "samsung-a35", body: ["#b9d2de", "#9ab4c2", "#7c96a4"], camera: "a-series" },
  { slug: "samsung-a15", body: ["#3b4250", "#2b303c", "#1e222b"], camera: "a-series" }
];

await mkdir("public/images", { recursive: true });

for (const device of devices) {
  const [b1, b2, b3] = device.body;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    ${defs(device.slug, b1, b2, b3)}
    <rect width="${W}" height="${H}" fill="url(#bg-${device.slug})"/>
    <ellipse cx="${W / 2}" cy="${H * 0.42}" rx="${W * 0.62}" ry="${H * 0.4}" fill="url(#glow-${device.slug})"/>
    <ellipse cx="${W / 2}" cy="1060" rx="300" ry="46" fill="#000" opacity="0.55" filter="url(#soft-${device.slug})"/>
    ${barDevice(device.slug, { body1: b1, body2: b2, body3: b3, camera: device.camera })}
  </svg>`;
  await sharp(Buffer.from(svg)).webp({ quality: 84 }).toFile(`public/images/${device.slug}.webp`);
  console.log("rendered", device.slug);
}

for (const [slug, builder] of [
  ["samsung-z-fold-6", foldDevice],
  ["samsung-z-flip-6", flipDevice]
]) {
  const body = slug.includes("fold") ? ["#c2c6c9", "#a2a7ab", "#868b8f"] : ["#c2ddcf", "#a3c4b1", "#86a795"];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    ${defs(slug, body[0], body[1], body[2])}
    <rect width="${W}" height="${H}" fill="url(#bg-${slug})"/>
    <ellipse cx="${W / 2}" cy="${H * 0.42}" rx="${W * 0.62}" ry="${H * 0.4}" fill="url(#glow-${slug})"/>
    <ellipse cx="${W / 2}" cy="1030" rx="320" ry="50" fill="#000" opacity="0.55" filter="url(#soft-${slug})"/>
    ${builder(slug, { body1: body[0], body2: body[1], body3: body[2] })}
  </svg>`;
  await sharp(Buffer.from(svg)).webp({ quality: 84 }).toFile(`public/images/${slug}.webp`);
  console.log("rendered", slug);
}