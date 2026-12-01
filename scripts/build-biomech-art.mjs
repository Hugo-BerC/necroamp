// Renders the Biomechanical Nightmare artwork from the SVG sources in art-src/biomechanical-nightmare
// to WebP files in skins/biomechanical-nightmare/assets, at the pixel sizes of
// docs/design/biomechanical-artwork-contract.json. Deterministic: fixed seeds and fixed encoder settings.
// sharp is a devDependency used only by this script. It is never bundled into the app.
// Usage: node scripts/build-biomech-art.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { renderControls } from '../art-src/biomechanical-nightmare/controls.mjs';
import { renderFrames } from '../art-src/biomechanical-nightmare/frames.mjs';
import { SCENES } from '../art-src/biomechanical-nightmare/scenes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contract = JSON.parse(
  readFileSync(path.join(ROOT, 'docs/design/biomechanical-artwork-contract.json'), 'utf8'),
);
const byId = new Map(contract.assets.map((a) => [a.id, a]));
const PREVIEW_SOURCE = path.join(ROOT, 'art-src/biomechanical-nightmare/preview-source.png');
const MAX_RASTER = 3 * 1024 * 1024;
const MAX_TOTAL = 24 * 1024 * 1024;
const MAX_PIXELS = 64_000_000;
const MAX_ASSETS = 96;
const SVG_ICON_COUNT = 16;

const sources = { ...renderFrames(), ...renderControls() };
for (const [id, fn] of Object.entries(SCENES)) sources[id] = fn();

async function encode(buf, asset) {
  const opaque = asset.transparency === 'opaque';
  const img = () => sharp(buf, { density: 72 });
  if (opaque)
    return img()
      .flatten({ background: '#000000' })
      .webp({ quality: 80, effort: 6, smartSubsample: true })
      .toBuffer();
  let out = await img().webp({ lossless: true, effort: 6 }).toBuffer();
  if (out.length > asset.maxBytes)
    out = await img().webp({ quality: 88, alphaQuality: 92, effort: 6 }).toBuffer();
  return out;
}

let total = 0;
let pixels = 0;
let count = 0;
const failures = [];
for (const [id, svgText] of Object.entries(sources)) {
  const asset = byId.get(id);
  if (!asset) throw new Error(`No contract entry for ${id}`);
  const buf = await encode(Buffer.from(svgText), asset);
  const meta = await sharp(buf).metadata();
  if (meta.width !== asset.width || meta.height !== asset.height)
    failures.push(`${id}: ${meta.width}x${meta.height}, contract ${asset.width}x${asset.height}`);
  if (buf.length > asset.maxBytes || buf.length > MAX_RASTER)
    failures.push(`${id}: ${buf.length} bytes over ${asset.maxBytes}`);
  const dest = path.join(ROOT, asset.path);
  mkdirSync(path.dirname(dest), { recursive: true });
  writeFileSync(dest, buf);
  total += buf.length;
  pixels += meta.width * meta.height;
  count++;
  console.log(
    `${id.padEnd(28)} ${String(meta.width).padStart(4)}x${String(meta.height).padEnd(4)} ${String(buf.length).padStart(8)} B`,
  );
}

// Skin picker preview, 640x400. Uses a committed screenshot of the skin when present, else the app background.
{
  const asset = byId.get('preview');
  const input = existsSync(PREVIEW_SOURCE)
    ? PREVIEW_SOURCE
    : path.join(ROOT, byId.get('bg-app').path);
  const buf = await sharp(input)
    .resize(640, 400, { fit: 'cover' })
    .webp({ quality: 82, effort: 6 })
    .toBuffer();
  if (buf.length > asset.maxBytes)
    failures.push(`preview: ${buf.length} bytes over ${asset.maxBytes}`);
  writeFileSync(path.join(ROOT, asset.path), buf);
  total += buf.length;
  pixels += 640 * 400;
  count++;
  console.log(`${'preview'.padEnd(28)} 640x400  ${String(buf.length).padStart(8)} B`);
}

console.log(
  `\n${count} rasters, ${(total / 1048576).toFixed(2)} MiB, ${(pixels / 1e6).toFixed(2)} Mpx, assets with icons: ${count + SVG_ICON_COUNT}`,
);
if (total > 12.78 * 1048576) failures.push('pack over the contract maximum of 12.78 MiB');
if (total > MAX_TOTAL || pixels > MAX_PIXELS || count + SVG_ICON_COUNT > MAX_ASSETS)
  failures.push('engine limits exceeded');
if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}
