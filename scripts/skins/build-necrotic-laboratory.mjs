// Deterministic builder for the Necrotic Laboratory raster art.
// Every pixel is derived from material-only regions of the reference mockup
// (docs/design/references/zombieskin.png). No region containing UI text, UI
// icons, figures or faces is used. Run: node scripts/skins/build-necrotic-laboratory.mjs
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(root, 'docs/design/references/zombieskin.png');
const OUT = join(root, 'skins/necrotic-laboratory/assets');

// Reference regions: [left, top, width, height] in the 1448x1086 mockup.
const REGION = {
  rust: [728, 994, 56, 34], // corroded steel plate on the lab bench
  plate: [740, 998, 40, 26], // darker part of the same plate
  fluid: [632, 1004, 36, 26], // lime fluid inside a sample jar
  fog: [880, 1054, 240, 32], // purple smoke along the bottom edge
  stripA: [300, 398, 560, 22], // riveted steel bar above the playlist
  stripB: [930, 398, 430, 22], // stained steel bar above the equalizer
  hose: [0, 1030, 420, 56], // corrugated hose with fog
  bench: [600, 985, 260, 55], // bench machinery with a fluid jar
};

const crop = (r) => sharp(SRC).extract({ left: r[0], top: r[1], width: r[2], height: r[3] });

// Mirror 2x2 so the result tiles without visible seams.
async function mirrored(r) {
  const base = await crop(r).png().toBuffer();
  const flipX = await sharp(base).flop().png().toBuffer();
  const flipY = await sharp(base).flip().png().toBuffer();
  const flipXY = await sharp(base).flip().flop().png().toBuffer();
  return sharp({
    create: { width: r[2] * 2, height: r[3] * 2, channels: 3, background: '#000' },
  })
    .composite([
      { input: base, left: 0, top: 0 },
      { input: flipX, left: r[2], top: 0 },
      { input: flipY, left: 0, top: r[3] },
      { input: flipXY, left: r[2], top: r[3] },
    ])
    .png()
    .toBuffer();
}

async function save(img, rel, quality = 86) {
  const file = join(OUT, rel);
  await mkdir(dirname(file), { recursive: true });
  await sharp(await img.png().toBuffer())
    .webp({ quality, alpha: 90, effort: 5 })
    .toFile(file);
  console.log('wrote', rel);
}

const svg = (w, h, body) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);

async function tile(rel, region, size, mod, tintHex) {
  let img = sharp(await mirrored(region))
    .resize(size, size, { fit: 'fill', kernel: 'lanczos3' })
    .modulate(mod);
  if (tintHex) img = img.tint(tintHex);
  await save(img, rel);
}

// Fine seeded film grain (seamless: every pixel is independent), used at low opacity over lists.
function grain(size, seed) {
  let s = seed >>> 0;
  const d = Buffer.alloc(size * size * 3);
  for (let i = 0; i < size * size; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const v = 96 + ((s >>> 24) % 64);
    d[i * 3] = d[i * 3 + 1] = d[i * 3 + 2] = v;
  }
  return sharp(d, { raw: { width: size, height: size, channels: 3 } });
}

async function textures() {
  await tile('textures/rust-tile.webp', REGION.rust, 256, { brightness: 0.55, saturation: 0.8 });
  await tile('textures/blood-tile.webp', REGION.rust, 128, { brightness: 0.5 }, '#6a2b24');
  await tile(
    'textures/flesh-tile.webp',
    REGION.plate,
    128,
    { brightness: 0.5, saturation: 0.7 },
    '#4a3a4a',
  );
  await tile('textures/grime-tile.webp', REGION.fog, 128, { brightness: 0.4, saturation: 0.7 });
  await tile('textures/slime-tile.webp', REGION.fluid, 64, { brightness: 0.5, saturation: 0.45 });
  await save(grain(128, 5150), 'textures/grain-tile.webp');
}

async function backgrounds() {
  const vignette = svg(
    1600,
    1000,
    '<defs><radialGradient id="v" cx="50%" cy="45%" r="75%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#05020a" stop-opacity="0.8"/></radialGradient></defs><rect width="1600" height="1000" fill="url(#v)"/>',
  );
  const fog = await sharp(await mirrored(REGION.fog))
    .resize(1600, 1000, { fit: 'fill', kernel: 'lanczos3' })
    .blur(6)
    .modulate({ brightness: 0.5, saturation: 0.85 })
    .composite([{ input: vignette }]);
  await save(fog, 'backgrounds/fog-bg.webp', 80);

  const ph = await sharp(await mirrored(REGION.plate))
    .resize(400, 400, { fit: 'fill' })
    .blur(2)
    .modulate({ brightness: 0.35, saturation: 0.7 })
    .composite([
      {
        input: svg(
          400,
          400,
          '<defs><radialGradient id="g" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="#8a9b3c" stop-opacity="0.16"/><stop offset="1" stop-color="#000" stop-opacity="0.6"/></radialGradient></defs><rect width="400" height="400" fill="url(#g)"/>',
        ),
      },
    ]);
  await save(ph, 'backgrounds/art-placeholder.webp');

  await save(
    sharp(
      svg(
        64,
        36,
        '<defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.08"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/></linearGradient></defs><rect width="64" height="36" fill="url(#t)"/>',
      ),
    ),
    'backgrounds/titlebar-shade.webp',
  );

  const tb = await crop([320, 398, 128, 22])
    .resize(128, 36, { fit: 'fill', kernel: 'lanczos3' })
    .modulate({ brightness: 0.6, saturation: 0.8 });
  await save(tb, 'backgrounds/titlebar-tile.webp');

  const vis = await sharp(await mirrored([880, 1054, 200, 32]))
    .resize(800, 200, { fit: 'fill', kernel: 'lanczos3' })
    .blur(4)
    .modulate({ brightness: 0.35, saturation: 1, hue: -150 });
  await save(vis, 'backgrounds/vis-bg.webp', 80);
}

// Nine-slice frame: four bands cut from a steel strip, mitred at the corners.
async function frame(rel, strip, band, { size = band * 3, mod, tintLine } = {}) {
  let hb = crop(strip).resize(size, band, { fit: 'fill', kernel: 'lanczos3' });
  if (mod) hb = hb.modulate(mod);
  const top = await hb.png().toBuffer();
  const bottom = await sharp(top).flip().png().toBuffer();
  const left = await sharp(top).rotate(270).png().toBuffer();
  const right = await sharp(top).rotate(90).png().toBuffer();
  const s = size;
  const b = band;
  const polys = {
    top: `0,0 ${s},0 ${s - b},${b} ${b},${b}`,
    bottom: `0,${s} ${s},${s} ${s - b},${s - b} ${b},${s - b}`,
    left: `0,0 ${b},${b} ${b},${s - b} 0,${s}`,
    right: `${s},0 ${s - b},${b} ${s - b},${s - b} ${s},${s}`,
  };
  const place = {
    top: [top, 0, 0],
    bottom: [bottom, 0, s - b],
    left: [left, 0, 0],
    right: [right, s - b, 0],
  };
  const layers = [];
  for (const k of Object.keys(polys)) {
    const [buf, l, t] = place[k];
    const masked = await sharp({
      create: { width: s, height: s, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([
        { input: buf, left: l, top: t },
        { input: svg(s, s, `<polygon points="${polys[k]}" fill="#fff"/>`), blend: 'dest-in' },
      ])
      .png()
      .toBuffer();
    layers.push({ input: masked });
  }
  const edge = tintLine
    ? `<rect x="${b - 1.5}" y="${b - 1.5}" width="${s - 2 * b + 3}" height="${s - 2 * b + 3}" fill="none" stroke="${tintLine}" stroke-width="2" opacity="0.85"/>`
    : `<rect x="${b - 0.5}" y="${b - 0.5}" width="${s - 2 * b + 1}" height="${s - 2 * b + 1}" fill="none" stroke="#000" stroke-width="1" opacity="0.7"/>`;
  layers.push({ input: svg(s, s, edge) });
  layers.push({
    input: svg(
      s,
      s,
      `<rect x="0.5" y="0.5" width="${s - 1}" height="${s - 1}" fill="none" stroke="#000" stroke-width="1" opacity="0.6"/>`,
    ),
  });
  await save(
    sharp({
      create: { width: s, height: s, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    }).composite(layers),
    rel,
    92,
  );
}

async function frames() {
  await frame('frames/frame-rust.webp', REGION.stripA, 16, { mod: { brightness: 0.85 } });
  await frame('frames/frame-flesh.webp', REGION.stripB, 16, { mod: { brightness: 0.8 } });
  await frame('frames/frame-plate.webp', REGION.stripA, 20, {
    mod: { brightness: 0.6, saturation: 0.8 },
  });
  await frame('frames/frame-tank.webp', REGION.stripB, 16, {
    mod: { brightness: 0.75 },
    tintLine: '#8a9b3c',
  });
  await frame('frames/frame-inset.webp', REGION.stripA, 8, { size: 24, mod: { brightness: 0.45 } });
  await frame('frames/frame-window.webp', REGION.stripB, 8, { size: 24, mod: { brightness: 0.6 } });
}

// Control faces: reference material clipped to a shape, with bevel overlays.
async function face(rel, region, w, h, shape, overlay, mod = {}, tintHex) {
  let img = sharp(await mirrored(region))
    .resize(w, h, { fit: 'fill', kernel: 'lanczos3' })
    .modulate(mod);
  if (tintHex) img = img.tint(tintHex);
  const base = await img.png().toBuffer();
  const layered = await sharp(base)
    .ensureAlpha()
    .composite([{ input: svg(w, h, overlay) }, { input: svg(w, h, shape), blend: 'dest-in' }])
    .png()
    .toBuffer();
  await save(sharp(layered), rel, 92);
}

const bevelCircle = (w, lit) => {
  const r = w / 2;
  const ring = lit ? '#8a9b3c' : '#000';
  return `<defs><radialGradient id="h" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity="0.28"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></radialGradient></defs>
<circle cx="${r}" cy="${r}" r="${r}" fill="url(#h)"/>
<circle cx="${r}" cy="${r}" r="${r - 2}" fill="none" stroke="${ring}" stroke-width="${lit ? 4 : 3}" opacity="${lit ? 0.9 : 0.75}"/>
<circle cx="${r}" cy="${r}" r="${r * 0.62}" fill="none" stroke="#000" stroke-width="2" opacity="0.5"/>`;
};
const bevelRect = (w, h, rad, lit, hot) => {
  const ring = lit ? '#8a9b3c' : '#000';
  return `<defs><linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.26"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.5"/></linearGradient></defs>
<rect width="${w}" height="${h}" rx="${rad}" fill="url(#h)"/>
${hot ? `<rect width="${w}" height="${h}" rx="${rad}" fill="#8a9b3c" opacity="0.2"/>` : ''}
<rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" rx="${rad}" fill="none" stroke="${ring}" stroke-width="${lit ? 3 : 2.5}" opacity="${lit ? 0.9 : 0.75}"/>`;
};
const circle = (w) => `<circle cx="${w / 2}" cy="${w / 2}" r="${w / 2}" fill="#fff"/>`;
const rrect = (w, h, r) => `<rect width="${w}" height="${h}" rx="${r}" fill="#fff"/>`;

async function controls() {
  await face('controls/face-round.webp', REGION.rust, 96, 96, circle(96), bevelCircle(96, false), {
    brightness: 0.8,
  });
  await face(
    'controls/face-round-lit.webp',
    REGION.rust,
    96,
    96,
    circle(96),
    bevelCircle(96, true),
    { brightness: 1.05 },
  );
  // Play button: dirty glass dome over lime fluid, rimmed by rusted steel.
  const dome = (
    hot,
  ) => `<defs><radialGradient id="d" cx="40%" cy="32%" r="70%"><stop offset="0" stop-color="#b9c48a" stop-opacity="${hot ? 0.6 : 0.4}"/><stop offset="0.6" stop-color="#8a9b3c" stop-opacity="${hot ? 0.28 : 0.1}"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></radialGradient></defs>
<circle cx="64" cy="64" r="64" fill="#000" opacity="0.25"/>
<circle cx="64" cy="64" r="46" fill="url(#d)"/>
<circle cx="64" cy="64" r="46" fill="none" stroke="#000" stroke-width="3" opacity="0.8"/>
<circle cx="64" cy="64" r="61" fill="none" stroke="${hot ? '#8a9b3c' : '#000'}" stroke-width="${hot ? 4 : 3}" opacity="0.85"/>`;
  await face('controls/face-bulb.webp', REGION.rust, 128, 128, circle(128), dome(false), {
    brightness: 0.85,
  });
  await face('controls/face-bulb-hot.webp', REGION.fluid, 128, 128, circle(128), dome(true), {
    brightness: 1.1,
  });
  await face(
    'controls/face-plate.webp',
    REGION.rust,
    96,
    72,
    rrect(96, 72, 10),
    bevelRect(96, 72, 10, false, false),
    { brightness: 0.8 },
  );
  await face(
    'controls/face-plate-close.webp',
    REGION.rust,
    96,
    72,
    rrect(96, 72, 10),
    bevelRect(96, 72, 10, false, false),
    { brightness: 0.8 },
    '#7a2c24',
  );
  await face(
    'controls/face-toggle.webp',
    REGION.plate,
    96,
    96,
    rrect(96, 96, 14),
    bevelRect(96, 96, 14, false, false),
    { brightness: 0.85 },
  );
  await face(
    'controls/face-toggle-on.webp',
    REGION.plate,
    96,
    96,
    rrect(96, 96, 14),
    bevelRect(96, 96, 14, true, true),
    { brightness: 1 },
  );

  const groove = (w, h, vertical) => {
    const g = vertical
      ? `<linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0.85"/><stop offset="0.5" stop-color="#000" stop-opacity="0.35"/><stop offset="1" stop-color="#000" stop-opacity="0.75"/></linearGradient>`
      : `<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.85"/><stop offset="0.5" stop-color="#000" stop-opacity="0.35"/><stop offset="1" stop-color="#000" stop-opacity="0.75"/></linearGradient>`;
    const spec = vertical
      ? `<rect x="${w * 0.2}" y="8" width="3" height="${h - 16}" rx="1.5" fill="#fff" opacity="0.38"/><rect x="${w * 0.74}" y="14" width="1.5" height="${h - 28}" rx="1" fill="#cfe0d6" opacity="0.18"/>`
      : `<rect x="8" y="${h * 0.2}" width="${w - 16}" height="3" rx="1.5" fill="#fff" opacity="0.38"/><rect x="14" y="${h * 0.74}" width="${w - 28}" height="1.5" rx="1" fill="#cfe0d6" opacity="0.18"/>`;
    return `<defs>${g}</defs><rect width="${w}" height="${h}" fill="url(#g)"/>${spec}<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${Math.min(w, h) / 2 - 1}" fill="none" stroke="#9fb4aa" stroke-opacity="0.45" stroke-width="1.5"/><rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="${Math.min(w, h) / 2}" fill="none" stroke="#000" stroke-width="1.5"/>`;
  };
  await face(
    'controls/groove-h.webp',
    REGION.fog,
    256,
    24,
    rrect(256, 24, 12),
    groove(256, 24, false),
    { brightness: 0.35 },
  );
  await face(
    'controls/groove-v.webp',
    REGION.fog,
    24,
    256,
    rrect(24, 256, 12),
    groove(24, 256, true),
    { brightness: 0.35 },
  );

  // Toxic fluid fill for the equalizer tubes: lime fluid from the sample jar, bubbles and a glass sheen.
  const fluid = async (rel, tint) => {
    let bubbles = '';
    let s = 7;
    for (let i = 0; i < 26; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const cx = 4 + ((s >>> 8) % 17);
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const cy = 6 + ((s >>> 8) % 244);
      bubbles += `<circle cx="${cx}" cy="${cy}" r="${1 + (i % 3)}" fill="#e8ffb0" opacity="0.28"/>`;
    }
    const ov = `<defs><linearGradient id="f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0.45"/><stop offset="0.3" stop-color="#fff" stop-opacity="0.22"/><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.5"/></linearGradient></defs><rect width="24" height="256" fill="url(#f)"/>${bubbles}`;
    await face(
      rel,
      REGION.fluid,
      24,
      256,
      rrect(24, 256, 10),
      ov,
      { brightness: 0.95, saturation: 0.9 },
      tint,
    );
  };
  await fluid('controls/fill-eq-vertical.webp');
  await fluid('controls/fill-eq-amber.webp', '#d9962a');
  const diamond = `<polygon points="32,0 64,32 32,64 0,32" fill="#fff"/>`;
  const diamondOv = `<defs><linearGradient id="h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.35"/><stop offset="0.55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></linearGradient></defs><polygon points="32,0 64,32 32,64 0,32" fill="url(#h)"/><polygon points="32,3 61,32 32,61 3,32" fill="none" stroke="#8a9b3c" stroke-width="3" opacity="0.9"/><polygon points="32,0 64,32 32,64 0,32" fill="none" stroke="#000" stroke-width="2"/>`;
  await face('controls/thumb-diamond.webp', REGION.rust, 64, 64, diamond, diamondOv, {
    brightness: 1,
  });
  await face(
    'controls/thumb-block.webp',
    REGION.rust,
    88,
    68,
    rrect(88, 68, 8),
    bevelRect(88, 68, 8, true, false) +
      '<rect x="8" y="31" width="72" height="6" rx="3" fill="#8a9b3c" opacity="0.9"/>',
    { brightness: 1 },
  );
  await face(
    'controls/thumb-bar.webp',
    REGION.rust,
    120,
    60,
    rrect(120, 60, 8),
    bevelRect(120, 60, 8, true, false) +
      '<rect x="10" y="27" width="100" height="6" rx="3" fill="#f2b134" opacity="0.9"/>',
    { brightness: 1 },
  );

  const sw = (
    on,
  ) => `<defs><linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.2"/><stop offset="1" stop-color="#000" stop-opacity="0.5"/></linearGradient></defs>
<rect width="112" height="56" rx="28" fill="${on ? '#8a9b3c' : '#000'}" opacity="${on ? 0.28 : 0.55}"/>
<rect width="112" height="56" rx="28" fill="url(#h)"/>
<circle cx="${on ? 84 : 28}" cy="28" r="20" fill="${on ? '#8a9b3c' : '#4a3a4a'}" opacity="${on ? 0.95 : 0.9}"/>
<circle cx="${on ? 84 : 28}" cy="28" r="20" fill="none" stroke="#000" stroke-width="3"/>
<rect x="1.5" y="1.5" width="109" height="53" rx="26.5" fill="none" stroke="${on ? '#8a9b3c' : '#000'}" stroke-width="3" opacity="0.85"/>`;
  await face('controls/switch-off.webp', REGION.fog, 112, 56, rrect(112, 56, 28), sw(false), {
    brightness: 0.4,
  });
  await face('controls/switch-on.webp', REGION.fog, 112, 56, rrect(112, 56, 28), sw(true), {
    brightness: 0.4,
  });
}

// Alpha overlay cut from a reference strip with feathered edges.
async function feathered(rel, region, w, h, { flip = false, fade = 0.18, mod = {} } = {}) {
  let img = crop(region).resize(w, h, { fit: 'fill', kernel: 'lanczos3' }).modulate(mod);
  if (flip) img = img.flop();
  const buf = await img.png().toBuffer();
  const f = Math.round(Math.min(w, h) * fade);
  const mask = svg(
    w,
    h,
    `<defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="${fade}" stop-color="#fff"/><stop offset="${1 - fade}" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="${f / h}" stop-color="#fff"/><stop offset="${1 - f / h}" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="m"><rect width="${w}" height="${h}" fill="url(#a)"/></mask></defs>
<g mask="url(#m)"><rect width="${w}" height="${h}" fill="url(#b)"/></g>`,
  );
  await save(
    sharp(buf)
      .ensureAlpha()
      .composite([{ input: mask, blend: 'dest-in' }]),
    rel,
    88,
  );
}

async function decor() {
  await feathered('decor/pipe-run.webp', REGION.hose, 840, 112, { mod: { brightness: 0.8 } });
  await feathered('decor/pipe-run-flip.webp', REGION.hose, 840, 112, {
    flip: true,
    mod: { brightness: 0.8 },
  });
  await feathered('decor/machinery.webp', REGION.bench, 520, 110, { mod: { brightness: 0.85 } });
  await save(
    sharp(
      svg(
        520,
        90,
        '<defs><radialGradient id="g" cx="50%" cy="100%" r="70%"><stop offset="0" stop-color="#8a9b3c" stop-opacity="0.8"/><stop offset="0.5" stop-color="#8a9b3c" stop-opacity="0.22"/><stop offset="1" stop-color="#8a9b3c" stop-opacity="0"/></radialGradient></defs><rect width="520" height="90" fill="url(#g)"/>',
      ),
    ),
    'decor/glow-pool.webp',
  );
}

async function preview() {
  const bg = await sharp(await mirrored(REGION.fog))
    .resize(640, 400, { fit: 'fill' })
    .blur(4)
    .modulate({ brightness: 0.5 })
    .png()
    .toBuffer();
  const band = (r, h) =>
    crop(r).resize(600, h, { fit: 'fill' }).modulate({ brightness: 0.85 }).png().toBuffer();
  const bench = await crop(REGION.bench).resize(520, 110, { fit: 'fill' }).png().toBuffer();
  await save(
    sharp(bg).composite([
      { input: await band(REGION.stripA, 22), left: 20, top: 20 },
      { input: await band(REGION.stripB, 22), left: 20, top: 150 },
      { input: await band(REGION.stripA, 22), left: 20, top: 250 },
      { input: bench, left: 60, top: 280 },
      {
        input: svg(
          640,
          400,
          '<rect x="40" y="60" width="560" height="70" fill="#080510" opacity="0.8"/><rect x="40" y="180" width="560" height="60" fill="#080510" opacity="0.7"/><rect x="60" y="92" width="360" height="6" rx="3" fill="#8a9b3c"/>',
        ),
      },
    ]),
    'preview.webp',
  );
}

await textures();
await backgrounds();
await frames();
await controls();
await decor();
await preview();
