// Derives the Morgul Revenant raster artwork from the user's reference mockup
// docs/design/references/morgul.png (1448x1086, AI generated, see skins/morgul-revenant/LICENSE-ASSETS.md).
// Only scenery, stone materials, frame ornaments and light are used. No region with baked UI text or icons.
// Deterministic: fixed crops, fixed encoder settings, seeded noise. sharp is a devDependency used only here.
// Usage: node scripts/skins/build-morgul-revenant.mjs
import { mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.join(ROOT, 'docs/design/references/morgul.png');
const OUT = path.join(ROOT, 'skins/morgul-revenant/assets');
for (const d of ['textures', 'backgrounds', 'frames', 'controls', 'decor']) {
  rmSync(path.join(OUT, d), { recursive: true, force: true });
  mkdirSync(path.join(OUT, d), { recursive: true });
}
rmSync(path.join(OUT, 'preview.svg'), { force: true });

const MAX_RASTER = 3 * 1024 * 1024;
const WEBP = { quality: 86, effort: 6, smartSubsample: true, alphaQuality: 92 };

// Crop of the reference as a PNG buffer, optionally scaled (lanczos3).
const crop = (l, t, w, h, scale = 1) => {
  let s = sharp(SRC).extract({ left: l, top: t, width: w, height: h });
  if (scale !== 1)
    s = s.resize(Math.round(w * scale), Math.round(h * scale), { kernel: 'lanczos3' });
  return s.png().toBuffer();
};
const png = (s) => s.png().toBuffer();
const save = async (rel, input, opts = {}) => {
  const file = path.join(OUT, rel);
  await sharp(input)
    .webp({ ...WEBP, ...opts })
    .toFile(file);
  if (statSync(file).size > MAX_RASTER) throw new Error(`${rel} exceeds 3 MiB`);
};

// 2x2 mirrored arrangement makes any crop seamlessly tileable.
async function mirrorTile(buf, size) {
  const { width: w, height: h } = await sharp(buf).metadata();
  const flop = await png(sharp(buf).flop());
  const flip = await png(sharp(buf).flip());
  const both = await png(sharp(buf).flip().flop());
  const big = await png(
    sharp({ create: { width: w * 2, height: h * 2, channels: 3, background: '#000' } }).composite([
      { input: buf, left: 0, top: 0 },
      { input: flop, left: w, top: 0 },
      { input: flip, left: 0, top: h },
      { input: both, left: w, top: h },
    ]),
  );
  return png(sharp(big).resize(size, size, { kernel: 'lanczos3' }));
}
// Luminance to alpha so bright light survives on any background (used with screen-like decor).
async function lumAlpha(buf, lo, gain) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
    data[i + 3] = Math.max(0, Math.min(255, Math.round((lum - lo) * gain)));
  }
  return png(sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }));
}
const gradMask = (w, h, { l = 0, r = 0, t = 0, b = 0 }) => {
  // Four overlapping feathers multiplied through nested masks would be heavy; use one luminance mask per axis.
  const px = (v, n) => (v ? v / n : 0);
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
<defs>
<linearGradient id="gx"><stop offset="0" stop-color="#000"/><stop offset="${px(l, w)}" stop-color="#fff"/><stop offset="${1 - px(r, w)}" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
<linearGradient id="gy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="${px(t, h)}" stop-color="#fff"/><stop offset="${1 - px(b, h)}" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
<mask id="mx"><rect width="${w}" height="${h}" fill="${l || r ? 'url(#gx)' : '#fff'}"/></mask>
</defs>
<rect width="${w}" height="${h}" fill="${t || b ? 'url(#gy)' : '#fff'}" mask="url(#mx)"/></svg>`,
  );
};
// Applies a feather (alpha) to an image using an SVG luminance mask.
async function feather(buf, w, h, f) {
  const m = await sharp(gradMask(w, h, f))
    .resize(w, h)
    .greyscale()
    .raw()
    .toBuffer();
  const { data } = await sharp(buf)
    .resize(w, h)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < w * h; i++) data[i * 4 + 3] = Math.round((data[i * 4 + 3] * m[i]) / 255);
  return png(sharp(data, { raw: { width: w, height: h, channels: 4 } }));
}
function noise(w, h, seed, alpha) {
  let s = seed >>> 0;
  const d = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const v = (s >>> 24) & 255;
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v;
    d[i * 4 + 3] = alpha;
  }
  return png(sharp(d, { raw: { width: w, height: h, channels: 4 } }));
}
const svg = (w, h, body, defs = '') =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${defs}</defs>${body}</svg>`,
  );

// ---------------------------------------------------------------- textures
// Panel stone is a calm, seamless, non-mirrored procedural plate (seeded value noise, wrapped blur),
// so no repeated kaleidoscope pattern shows. The reference rock crop is kept only for small control faces.
async function calmStone(size, seed, base, amp) {
  const n = size * 3;
  const rnd = (() => {
    let s = seed >>> 0;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) >>> 24) & 255;
  })();
  const field = async (sigma) => {
    const raw = Buffer.alloc(n * n);
    for (let i = 0; i < raw.length; i++) raw[i] = rnd();
    const out = await sharp(raw, { raw: { width: n, height: n, channels: 1 } })
      .blur(sigma)
      .normalise()
      .extract({ left: size, top: size, width: size, height: size })
      .raw()
      .toBuffer();
    return out;
  };
  const coarse = await field(Math.max(4, size / 14));
  const fine = await field(1.2);
  const d = Buffer.alloc(size * size * 3);
  for (let i = 0; i < size * size; i++) {
    const v = ((coarse[i] - 128) / 128) * amp + ((fine[i] - 128) / 128) * (amp * 0.45);
    d[i * 3] = Math.max(0, Math.min(255, Math.round(base[0] + v * 0.8)));
    d[i * 3 + 1] = Math.max(0, Math.min(255, Math.round(base[1] + v)));
    d[i * 3 + 2] = Math.max(0, Math.min(255, Math.round(base[2] + v * 0.85)));
  }
  return png(sharp(d, { raw: { width: size, height: size, channels: 3 } }));
}
// Rock crop (bottom-left rocks x105..233, y930..1058) is only used by small control faces.
const rockRaw = await mirrorTile(await crop(105, 930, 128, 128), 256);
const stoneTile = await png(sharp(rockRaw).modulate({ brightness: 0.8, saturation: 0.7 }));
const stoneMid = await calmStone(256, 1984, [24, 31, 27], 12);
await save('textures/stone-tile.webp', stoneMid);
// Real black stone from the reference rocks, kept dark, laid over the calm plate for visible grain.
const rockGrain = await png(sharp(rockRaw).modulate({ brightness: 0.5, saturation: 0.3 }));
const stoneDark = await png(
  sharp(await calmStone(256, 77, [10, 15, 12], 5)).composite([
    { input: rockGrain, blend: 'screen' },
  ]),
);
await save('textures/stone-glass.webp', stoneDark);
const ironTile = await calmStone(128, 313, [17, 23, 19], 8);
await save('textures/iron-tile.webp', ironTile);
await save('textures/void-tile.webp', await calmStone(64, 9, [9, 14, 11], 5));

// ------------------------------------------------------------- backgrounds
{
  const W = 1600;
  const H = 1000;
  const K = W / 1448;
  // mid: one smooth, non-tiled dark plate with soft fog, no repeated pattern.
  const lowW = 14;
  const lowH = 9;
  let sd = 4242;
  const low = Buffer.alloc(lowW * lowH);
  for (let i = 0; i < low.length; i++) {
    sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0;
    low[i] = 40 + ((sd >>> 24) % 170);
  }
  const fogGrey = await sharp(low, { raw: { width: lowW, height: lowH, channels: 1 } })
    .resize(W, H, { kernel: 'cubic' })
    .blur(24)
    .raw()
    .toBuffer();
  const midRaw = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) {
    const v = fogGrey[i] / 255;
    midRaw[i * 3] = Math.round(4 + v * 9);
    midRaw[i * 3 + 1] = Math.round(8 + v * 17);
    midRaw[i * 3 + 2] = Math.round(6 + v * 12);
  }
  const mid = await png(sharp(midRaw, { raw: { width: W, height: H, channels: 3 } }));
  // top: ridge of the fortress, mirrored around the central spire (x725), logo side not used.
  const topRight = await crop(725, 0, 723, 96);
  const topL = await png(sharp(topRight).flop());
  const topFull = await png(
    sharp({ create: { width: 1446, height: 96, channels: 3, background: '#000' } }).composite([
      { input: topL, left: 0, top: 0 },
      { input: topRight, left: 723, top: 0 },
    ]),
  );
  const topH = Math.round(96 * K);
  const top = await feather(
    await png(sharp(topFull).resize(W, topH, { kernel: 'lanczos3' })),
    W,
    topH,
    { b: 40 },
  );
  // bottom: ruins, gate and stairs (x0..1448, y790..1086).
  const botH = Math.round(296 * K);
  const bot = await feather(await crop(0, 790, 1448, 296, K), W, botH, { t: 110 });
  // gate extension upward, aligned to the same scale (x585..850, y735..1086).
  const gw = Math.round(265 * K);
  const gh = Math.round(351 * K);
  const gate = await feather(await crop(585, 735, 265, 351, K), gw, gh, { l: 36, r: 36, t: 60 });
  const base = await png(
    sharp(mid).composite([
      { input: top, left: 0, top: 0 },
      { input: bot, left: 0, top: H - botH },
      { input: gate, left: Math.round(585 * K), top: H - gh },
      {
        input: svg(
          W,
          H,
          '<rect width="100%" height="100%" fill="url(#v)"/>',
          '<radialGradient id="v" cx="50%" cy="50%" r="75%"><stop offset="0.45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/></radialGradient>',
        ),
        left: 0,
        top: 0,
      },
      { input: await noise(W, H, 1984, 10), left: 0, top: 0 },
    ]),
  );
  const calm = await png(sharp(base).modulate({ saturation: 0.85, brightness: 1.2 }));
  await save('backgrounds/vault.webp', await png(sharp(calm).flatten({ background: '#000' })), {
    quality: 82,
  });
  await save(
    'preview.webp',
    await png(sharp(base).resize(640, 400, { kernel: 'lanczos3' }).flatten({ background: '#000' })),
    { quality: 80 },
  );
}
// vis-bg: the fortress gate and staircase (x450..1000, y780..1086), darkened, behind the visualizer, 640x356.
await save(
  'backgrounds/vis-bg.webp',
  await png(
    sharp(await crop(450, 780, 550, 306))
      .resize(640, 356, { fit: 'fill', kernel: 'lanczos3' })
      .modulate({ brightness: 0.55, saturation: 0.8 }),
  ),
); // titlebar-tile: iron rock strip 128x36.
await save(
  'backgrounds/titlebar-tile.webp',
  await png(
    sharp(await png(sharp(ironTile).modulate({ brightness: 0.8 }))).extract({
      left: 0,
      top: 20,
      width: 128,
      height: 36,
    }),
  ),
);
// art-placeholder: the fortress picture from the album art box (x184..332, y190..326).
await save('backgrounds/art-placeholder.webp', await crop(184, 190, 148, 136, 2));

// ------------------------------------------------------------------ frames
// Spiked frame corners of the playlist panel (x279.., y414..), upscaled 2x; edges are the plain border strips.
async function buildFrame(file, n, bt) {
  const c2 = 2 * n;
  const b2 = 2 * bt;
  const C = c2 * 2 + 64;
  const tl = await crop(279, 414, n, n, 2);
  const topE = await crop(400, 414, 32, bt, 2);
  const leftE = await crop(279, 500, bt, 32, 2);
  const tr = await png(sharp(tl).flop());
  const bl = await png(sharp(tl).flip());
  const br = await png(sharp(tl).flip().flop());
  const botE = await png(sharp(topE).flip());
  const rightE = await png(sharp(leftE).flop());
  // tile each edge strip to 64 along its axis (strips are 64 already: 32 px x2)
  const layers = [
    { input: tl, left: 0, top: 0 },
    { input: tr, left: C - c2, top: 0 },
    { input: bl, left: 0, top: C - c2 },
    { input: br, left: C - c2, top: C - c2 },
    { input: topE, left: c2, top: 0 },
    { input: botE, left: c2, top: C - b2 },
    { input: leftE, left: 0, top: c2 },
    { input: rightE, left: C - b2, top: c2 },
  ];
  const img = await png(
    sharp({
      create: { width: C, height: C, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    }).composite(layers),
  );
  await save(file, await png(sharp(img).modulate({ brightness: 1.0, saturation: 0.9 })), {
    quality: 90,
  });
}
await buildFrame('frames/frame-spire.webp', 36, 16);
await buildFrame('frames/frame-carved.webp', 24, 14);

// ---------------------------------------------------------------- controls
const STONE = await sharp(stoneTile).modulate({ brightness: 0.85 }).png().toBuffer();
const shapes = {
  diamond: (w, h) => `M${w / 2} 1 L${w - 1} ${h / 2} L${w / 2} ${h - 1} L1 ${h / 2} Z`,
  hex: (w, h) =>
    `M${w * 0.25} 1 L${w * 0.75} 1 L${w - 1} ${h / 2} L${w * 0.75} ${h - 1} L${w * 0.25} ${h - 1} L1 ${h / 2} Z`,
  slab: (w, h) =>
    `M5 1 L${w - 5} 1 L${w - 1} 5 L${w - 1} ${h - 5} L${w - 5} ${h - 1} L5 ${h - 1} L1 ${h - 5} L1 5 Z`,
  lancet: (w, h) =>
    `M1 ${h - 1} L1 ${h * 0.5} Q1 ${h * 0.14} ${w / 2} 1 Q${w - 1} ${h * 0.14} ${w - 1} ${h * 0.5} L${w - 1} ${h - 1} Z`,
  gate: (w, h) =>
    `M${w / 2} 1 L${w - 3} ${h * 0.2} L${w - 3} ${h * 0.78} L${w / 2} ${h - 1} L3 ${h * 0.78} L3 ${h * 0.2} Z`,
};
async function face(file, kind, w, h, lit, base = STONE) {
  const d = shapes[kind](w, h);
  const rim = lit ? '#8CF5B0' : '#55665D';
  const bevel = svg(
    w,
    h,
    `<path d="${d}" fill="url(#sh)"/>${lit ? `<path d="${d}" fill="url(#gl)"/>` : ''}<path d="${d}" fill="none" stroke="#000" stroke-opacity=".85" stroke-width="5" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${rim}" stroke-opacity="${lit ? 0.95 : 0.8}" stroke-width="2" stroke-linejoin="round"/>`,
    `<linearGradient id="sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient><radialGradient id="gl" cx="50%" cy="55%" r="55%"><stop offset="0" stop-color="#6CFF9A" stop-opacity=".45"/><stop offset="1" stop-color="#6CFF9A" stop-opacity="0"/></radialGradient>`,
  );
  const mask = svg(w, h, `<path d="${d}" fill="#fff"/>`);
  const b = await png(
    sharp(base)
      .resize(w, h, { fit: 'cover' })
      .composite([{ input: bevel }]),
  );
  await save(
    file,
    await png(
      sharp(b)
        .ensureAlpha()
        .composite([{ input: mask, blend: 'dest-in' }]),
    ),
    { quality: 90 },
  );
}
await face('controls/face-diamond.webp', 'diamond', 68, 68, false);
await face('controls/face-diamond-lit.webp', 'diamond', 68, 68, true);
await face('controls/face-hex.webp', 'hex', 68, 68, false);
await face('controls/face-hex-checked.webp', 'hex', 68, 68, true);
await face('controls/face-slab.webp', 'slab', 56, 56, false);
await face('controls/face-lancet.webp', 'lancet', 60, 52, false);
// gate faces use the real glowing gate light (x690..760, y800..910); lit is full strength, idle is dimmed.
const gateArt = await crop(690, 800, 70, 110, 2);
await face('controls/face-gate-lit.webp', 'gate', 112, 122, true, gateArt);
await face(
  'controls/face-gate.webp',
  'gate',
  112,
  122,
  false,
  await png(sharp(gateArt).modulate({ brightness: 0.55, saturation: 0.8 })),
);
// sliders: dark inset grooves from the dark stone.
async function groove(file, w, h) {
  const horizontal = w > h;
  const inset = svg(
    w,
    h,
    `<rect width="${w}" height="${h}" fill="url(#g)"/><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" fill="none" stroke="#000" stroke-opacity=".9"/>`,
    `<linearGradient id="g" x1="0" y1="0" x2="${horizontal ? 0 : 1}" y2="${horizontal ? 1 : 0}"><stop offset="0" stop-color="#000" stop-opacity=".75"/><stop offset=".5" stop-color="#000" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity=".08"/></linearGradient>`,
  );
  await save(
    file,
    await png(
      sharp(stoneDark)
        .extract({ left: 0, top: 0, width: w, height: h })
        .composite([{ input: inset }]),
    ),
  );
}
await groove('controls/groove-h.webp', 256, 24);
await groove('controls/groove-v.webp', 28, 256);
// thumbs: stone body with a spectral crystal.
async function thumb(file, w, h, kind) {
  const d =
    kind === 'bar'
      ? `M4 1 H${w - 4} L${w - 1} 4 V${h - 4} L${w - 4} ${h - 1} H4 L1 ${h - 4} V4 Z`
      : shapes.diamond(w, h);
  const crystal =
    kind === 'bar'
      ? `<rect x="${w * 0.2}" y="${h / 2 - 2}" width="${w * 0.6}" height="4" fill="#9CF8BC"/>`
      : `<path d="${shapes.diamond(w * 0.5, h * 0.5)}" transform="translate(${w * 0.25} ${h * 0.25})" fill="#9CF8BC"/>`;
  const art = svg(
    w,
    h,
    `<path d="${d}" fill="url(#sh)"/><path d="${d}" fill="none" stroke="#000" stroke-width="5" stroke-linejoin="round" stroke-opacity=".85"/><path d="${d}" fill="none" stroke="#8CF5B0" stroke-width="2" stroke-linejoin="round"/>${crystal}`,
    '<linearGradient id="sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>',
  );
  const b = await png(
    sharp(STONE)
      .resize(w, h, { fit: 'cover' })
      .composite([{ input: art }]),
  );
  await save(
    file,
    await png(
      sharp(b)
        .ensureAlpha()
        .composite([{ input: svg(w, h, `<path d="${d}" fill="#fff"/>`), blend: 'dest-in' }]),
    ),
    { quality: 90 },
  );
}
await thumb('controls/thumb-diamond.webp', 48, 60, 'diamond');
await thumb('controls/thumb-bar.webp', 68, 32, 'bar');
// switches: stone slab with a lit or unlit slot.
async function sw(file, on) {
  const w = 112;
  const h = 56;
  const d = shapes.slab(w, h);
  const art = svg(
    w,
    h,
    `<path d="${d}" fill="none" stroke="#000" stroke-width="5" stroke-opacity=".85"/><path d="${d}" fill="none" stroke="${on ? '#8CF5B0' : '#55665D'}" stroke-width="2"/><rect x="${on ? 58 : 14}" y="14" width="40" height="28" rx="3" fill="${on ? '#8CF5B0' : '#1B2420'}" stroke="#000" stroke-width="2"/>`,
  );
  const b = await png(
    sharp(STONE)
      .resize(w, h, { fit: 'cover' })
      .composite([{ input: art }]),
  );
  await save(
    file,
    await png(
      sharp(b)
        .ensureAlpha()
        .composite([{ input: svg(w, h, `<path d="${d}" fill="#fff"/>`), blend: 'dest-in' }]),
    ),
    { quality: 90 },
  );
}
await sw('controls/switch-on.webp', true);
await sw('controls/switch-off.webp', false);

// ------------------------------------------------------------------- decor
// brazier-flame: green brazier flame and bowl (x1335..1425, y715..845).
await save(
  'decor/brazier-flame.webp',
  await feather(await lumAlpha(await crop(1335, 715, 90, 130, 2), 30, 3), 180, 260, {
    l: 40,
    r: 40,
    t: 30,
    b: 60,
  }),
  { quality: 88 },
);
// mist: blurred storm cloud bands, light only (screen blended in the manifest).
await save(
  'decor/mist-a.webp',
  await png(
    sharp(await crop(200, 4, 520, 70))
      .resize(1024, 160, { fit: 'fill' })
      .blur(8),
  ),
  { quality: 70 },
);
await save(
  'decor/mist-b.webp',
  await png(
    sharp(await crop(860, 4, 560, 66))
      .resize(1024, 128, { fit: 'fill' })
      .blur(8),
  ),
  { quality: 70 },
);

// ------------------------------------------------------------------- limits
let total = 0;
let count = 0;
const walk = (d) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else {
      total += statSync(p).size;
      count++;
    }
  }
};
walk(OUT);
console.log(`morgul-revenant assets: ${count} files, ${(total / 1048576).toFixed(2)} MiB`);
if (total > 24 * 1048576 || count > 96) throw new Error('skin budget exceeded');
