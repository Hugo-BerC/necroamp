// Deterministic build of the Biomechanical Nightmare raster art.
// Every pixel is derived from the owner-supplied reference mockup
// docs/design/references/alienskin.png (1448x1086) by cropping, resampling,
// masking, grading and compositing with sharp. Only scenery, materials and
// ornaments are used. No region containing baked UI text or icons is sampled.
// Usage: node scripts/skins/build-biomechanical-nightmare.mjs
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'docs/design/references/alienskin.png');
const OUT = join(ROOT, 'skins/biomechanical-nightmare/assets');
const WEBP = { quality: 84, alphaQuality: 90, effort: 5 };
const GREEN = '#6fb89f';

// Reference regions [left, top, width, height] in source pixels.
const REGION = {
  tunnelBand: [0, 810, 1448, 276], // dark tunnel + bone arches + hoses, below all UI text
  tunnelWide: [480, 815, 520, 173], // arched tunnel centre
  tunnelSquare: [590, 810, 270, 270], // tunnel, vanishing point
  glow: [670, 808, 120, 66], // tunnel light for the bloom
  hose: [0, 0, 80, 152], // ribbed hose bundle, top-left margin
  hoseTexture: [4, 10, 70, 70], // dense ribbed tube
  boneStrip: [0, 1030, 1448, 41], // hoses and floor, bottom edge
  spine: [6, 330, 58, 518], // left outer bone column
  bone: [
    [1150, 830, 200, 200],
    [1248, 830, 200, 200],
    [330, 810, 200, 200],
    [430, 810, 200, 200],
    [1050, 812, 200, 200],
    [60, 810, 200, 200],
    [200, 830, 200, 200],
  ],
  seekFill: [360, 278, 380, 9], // sea-green fill of the seek bar (no text)
  thumbSeek: [751, 265, 28, 28],
  thumbVolume: [1185, 341, 28, 28],
  thumbEq: [998, 562, 28, 28],
  bars: [780, 225, 60, 22], // spectrum bars, for the lamp strip
};

const rect = (name, i) => {
  const r = i === undefined ? REGION[name] : REGION[name][i];
  return { left: r[0], top: r[1], width: r[2], height: r[3] };
};
const svg = (w, h, body) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);

// The reference shows a human silhouette at the end of the corridor. Paint it out by stretching
// the clean corridor floor and light just beside it over the figure, feathered at the edges.
async function cleanSource() {
  const patchSrc = await sharp(SRC)
    .extract({ left: 762, top: 862, width: 26, height: 84 })
    .resize(52, 84, { fit: 'fill' })
    .blur(1.5)
    .png()
    .toBuffer();
  const feather = svg(
    52,
    84,
    '<defs><radialGradient id="r" cx=".5" cy=".5" r=".5"><stop offset=".62" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="52" height="84" fill="url(#r)"/>',
  );
  const soft = await sharp(patchSrc)
    .ensureAlpha()
    .composite([{ input: feather, blend: 'dest-in' }])
    .png()
    .toBuffer();
  return sharp(SRC)
    .composite([{ input: soft, left: 709, top: 862 }])
    .png()
    .toBuffer();
}
const CLEAN = await cleanSource();

async function crop(box, w, h, { sat = 1, bright = 1, blur = 0 } = {}) {
  let p = sharp(CLEAN)
    .extract(typeof box === 'string' ? rect(box) : box)
    .resize(w, h, { fit: 'cover', kernel: 'lanczos3' });
  if (blur) p = p.blur(blur);
  return p.modulate({ saturation: sat, brightness: bright }).removeAlpha().png().toBuffer();
}
const boneAt = (i, w, h, o) => crop(rect('bone', i), w, h, o);

async function write(rel, pipeline) {
  const file = join(OUT, rel);
  mkdirSync(dirname(file), { recursive: true });
  await pipeline.webp(WEBP).toFile(file);
}
const mask = (buf, maskSvg) =>
  sharp(buf)
    .ensureAlpha()
    .composite([{ input: maskSvg, blend: 'dest-in' }]);

// ---- backgrounds ---------------------------------------------------------
async function backgrounds() {
  const W = 2400;
  const H = 1600;
  const bandH = 474;
  const n = await crop('tunnelBand', W, bandH, { sat: 0.85, bright: 0.9 });
  const f = await sharp(n).flip().png().toBuffer();
  const topPart = await sharp(f)
    .extract({ left: 0, top: bandH - 178, width: W, height: 178 })
    .png()
    .toBuffer();
  const shade = svg(
    W,
    H,
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".80"/><stop offset=".55" stop-opacity=".62"/><stop offset=".78" stop-opacity=".45"/><stop offset="1" stop-opacity=".12"/></linearGradient><radialGradient id="v" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-opacity="0"/><stop offset="1" stop-opacity=".55"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><rect width="100%" height="100%" fill="url(#v)"/>`,
  );
  const bg = await sharp({ create: { width: W, height: H, channels: 3, background: '#050807' } })
    .composite([
      { input: topPart, left: 0, top: 0 },
      { input: n, left: 0, top: 178 },
      { input: f, left: 0, top: 178 + bandH },
      { input: n, left: 0, top: 178 + 2 * bandH },
      { input: shade, left: 0, top: 0 },
    ])
    .png()
    .toBuffer();
  await write('backgrounds/bg-app.webp', sharp(bg));
  await write('preview.webp', sharp(bg).resize(640, 400, { fit: 'cover' }));

  const vis = await crop('tunnelWide', 1200, 400, { sat: 0.85, bright: 0.5 });
  await write(
    'backgrounds/bg-visualizer.webp',
    sharp(vis).composite([
      {
        input: svg(1200, 400, '<rect width="100%" height="100%" fill="#000" fill-opacity=".35"/>'),
      },
    ]),
  );
  const tb = await crop('boneStrip', 2400, 68, { sat: 0.8, bright: 0.65 });
  await write('backgrounds/bg-titlebar.webp', sharp(tb));
  const art = await crop('tunnelSquare', 512, 512, { sat: 0.9, bright: 0.85 });
  await write('backgrounds/bg-artwork-placeholder.webp', sharp(art));
}

// ---- panel relief: calm, low-contrast ribbed tile for panel interiors ----
async function panelRelief() {
  const q = await crop('hoseTexture', 64, 64, { sat: 0.2, bright: 0.28 });
  const fx = await sharp(q).flop().png().toBuffer();
  const fy = await sharp(q).flip().png().toBuffer();
  const fxy = await sharp(q).flip().flop().png().toBuffer();
  const tile = await sharp({
    create: { width: 128, height: 128, channels: 3, background: '#0b0e0e' },
  })
    .composite([
      { input: q, left: 0, top: 0 },
      { input: fx, left: 64, top: 0 },
      { input: fy, left: 0, top: 64 },
      { input: fxy, left: 64, top: 64 },
    ])
    .png()
    .toBuffer();
  // Flatten contrast to a few percent around a near-black base so text zones stay calm.
  await write(
    'textures/panel-relief.webp',
    sharp(tile).greyscale().linear(0.35, 8).tint('#1c2321'),
  );
}

// ---- nine-slice frames ---------------------------------------------------
async function frames() {
  const defs = [
    ['window', 20, 0],
    ['visualizer', 12, 1],
    ['readout', 10, 2],
    ['equalizer', 8, 3],
    ['playlist', 8, 4],
    ['transport', 16, 5],
    ['artwork', 12, 6],
  ];
  for (const [name, s, i] of defs) {
    const tex = await boneAt(i, 256, 256, { sat: 0.55, bright: 1.05 });
    const ring = svg(
      256,
      256,
      `<rect width="256" height="256" fill="#fff"/><rect x="${s}" y="${s}" width="${256 - 2 * s}" height="${256 - 2 * s}" fill="#000"/>`,
    );
    const trim = svg(
      256,
      256,
      `<rect x=".5" y=".5" width="255" height="255" fill="none" stroke="#000" stroke-opacity=".7"/><rect x="1.5" y="1.5" width="253" height="253" fill="none" stroke="#fff" stroke-opacity=".22"/><rect x="${s - 1}" y="${s - 1}" width="${258 - 2 * s}" height="${258 - 2 * s}" fill="none" stroke="#000" stroke-opacity=".85" stroke-width="2"/><rect x="${s + 1}" y="${s + 1}" width="${254 - 2 * s}" height="${254 - 2 * s}" fill="none" stroke="${GREEN}" stroke-opacity=".28"/>`,
    );
    const base = await sharp(tex)
      .ensureAlpha()
      .composite([{ input: trim }])
      .png()
      .toBuffer();
    await write(`frames/frame-${name}.webp`, mask(base, ring));
  }
}

// ---- keys, toggles and window buttons -----------------------------------
const STATES = {
  normal: { sat: 0.5, bright: 0.95, ring: 0, glow: 0 },
  hover: { sat: 0.6, bright: 1.2, ring: 0.7, glow: 0.2 },
  pressed: { sat: 0.5, bright: 0.65, ring: 0.5, glow: 0, inset: true },
  playing: { sat: 0.6, bright: 1.05, ring: 1, glow: 0.3 },
  checked: { sat: 0.6, bright: 1.05, ring: 1, glow: 0.3 },
  disabled: { sat: 0.1, bright: 0.5, ring: 0, glow: 0, dim: true },
};

async function key(
  file,
  w,
  h,
  state,
  { round = 0.5, margin = 4, rimFrac = 0.14, boneIdx = 0 } = {},
) {
  const st = STATES[state];
  const bw = w - 2 * margin;
  const bh = h - 2 * margin;
  const rim = Math.max(3, Math.round(Math.min(bw, bh) * rimFrac));
  const r = Math.round(Math.min(bw, bh) * round);
  const ri = Math.max(2, r - rim);
  const bone = await boneAt(boneIdx, w, h, { sat: st.sat, bright: st.bright });
  const hose = await crop('hoseTexture', w, h, { sat: 0.4, bright: st.dim ? 0.18 : 0.3 });
  const outerMask = svg(
    w,
    h,
    `<rect x="${margin}" y="${margin}" width="${bw}" height="${bh}" rx="${r}" fill="#fff"/>`,
  );
  const innerMask = svg(
    w,
    h,
    `<rect x="${margin + rim}" y="${margin + rim}" width="${bw - 2 * rim}" height="${bh - 2 * rim}" rx="${ri}" fill="#fff"/>`,
  );
  const innerTex = await mask(hose, innerMask).png().toBuffer();
  const g = st.inset ? ['#000', '#fff'] : ['#fff', '#000'];
  const over = svg(
    w,
    h,
    `<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g[0]}" stop-opacity=".25"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="${g[1]}" stop-opacity=".1"/></linearGradient><radialGradient id="b" cx=".5" cy=".5" r=".5"><stop offset=".3" stop-color="${GREEN}" stop-opacity="${st.glow}"/><stop offset="1" stop-color="${GREEN}" stop-opacity="0"/></radialGradient></defs>
<rect x="${margin}" y="${margin}" width="${bw}" height="${bh}" rx="${r}" fill="none" stroke="#000" stroke-opacity=".85" stroke-width="2"/>
<rect x="${margin + rim}" y="${margin + rim}" width="${bw - 2 * rim}" height="${bh - 2 * rim}" rx="${ri}" fill="url(#b)" stroke="#000" stroke-opacity=".9" stroke-width="2"/>
<rect x="${margin + rim - 1}" y="${margin + rim - 1}" width="${bw - 2 * rim + 2}" height="${bh - 2 * rim + 2}" rx="${ri + 1}" fill="none" stroke="${GREEN}" stroke-opacity="${st.ring}" stroke-width="2"/>
<rect x="${margin}" y="${margin}" width="${bw}" height="${bh}" rx="${r}" fill="url(#a)"/>`,
  );
  const base = await sharp(bone)
    .ensureAlpha()
    .composite([{ input: innerTex }, { input: over }])
    .png()
    .toBuffer();
  await write(file, mask(base, outerMask));
}

async function controls() {
  for (const s of ['normal', 'hover', 'pressed', 'playing', 'disabled']) {
    await key(`controls/key-play-${s}.webp`, 160, 160, s, {
      round: 0.5,
      rimFrac: 0.12,
      boneIdx: 2,
    });
  }
  for (const s of ['normal', 'hover', 'pressed', 'disabled']) {
    await key(`controls/transport-${s}.webp`, 88, 88, s, { round: 0.34, boneIdx: 3 });
  }
  for (const s of ['normal', 'hover', 'pressed', 'checked', 'disabled']) {
    const f = s === 'checked' ? 'toggle-checked' : `toggle-${s}`;
    await key(`controls/${f}.webp`, 80, 80, s, { round: 0.3, boneIdx: 4 });
  }
  for (const s of ['normal', 'hover', 'pressed']) {
    await key(`controls/win-${s}.webp`, 68, 52, s, {
      round: 0.22,
      margin: 4,
      rimFrac: 0.16,
      boneIdx: 5,
    });
  }
  // Switches: dark hose body, bone rim, knob left (off) or right with sea-green body (on).
  for (const on of [false, true]) {
    const w = 96;
    const h = 48;
    const body = await crop('hoseTexture', w, h, { sat: 0.4, bright: 0.3 });
    const bone = await boneAt(1, w, h, { sat: 0.5, bright: 1 });
    const fillTex = await crop('seekFill', w, h, { sat: 0.8, bright: 0.62 });
    const pill = svg(w, h, `<rect x="2" y="4" width="92" height="40" rx="20" fill="#fff"/>`);
    const inner = svg(w, h, `<rect x="6" y="8" width="84" height="32" rx="16" fill="#fff"/>`);
    const bodyI = await mask(on ? fillTex : body, inner)
      .png()
      .toBuffer();
    const knobX = on ? 66 : 30;
    const knob = svg(
      w,
      h,
      `<rect x="2" y="4" width="92" height="40" rx="20" fill="none" stroke="#000" stroke-opacity=".85" stroke-width="2"/><rect x="6" y="8" width="84" height="32" rx="16" fill="none" stroke="#000" stroke-opacity=".9" stroke-width="2"/><circle cx="${knobX}" cy="24" r="14" fill="#cfd3cf" stroke="#000" stroke-width="2"/><circle cx="${knobX}" cy="24" r="9" fill="#8d938f"/><circle cx="${knobX - 3}" cy="20" r="3" fill="#fff" fill-opacity=".5"/>`,
    );
    const base = await sharp(bone)
      .ensureAlpha()
      .composite([{ input: bodyI }, { input: knob }])
      .png()
      .toBuffer();
    await write(`controls/switch-${on ? 'on' : 'off'}.webp`, mask(base, pill));
  }
}

// ---- tracks, fills, thumbs ----------------------------------------------
async function track(w, h, groove) {
  const tex = await crop('hoseTexture', w, h, { sat: 0.4, bright: 0.45 });
  const r = Math.floor(h / 2);
  const m = svg(w, h, `<rect width="${w}" height="${h}" rx="${r}" fill="#fff"/>`);
  const o = svg(
    w,
    h,
    `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${r - 1}" fill="none" stroke="#000" stroke-opacity=".9" stroke-width="2"/><rect x="${groove}" y="${Math.floor(h / 2) - 2}" width="${w - 2 * groove}" height="4" rx="2" fill="#000" fill-opacity=".7"/><rect x="${groove}" y="${h - 4}" width="${w - 2 * groove}" height="1" fill="#fff" fill-opacity=".18"/>`,
  );
  return mask(
    await sharp(tex)
      .ensureAlpha()
      .composite([{ input: o }])
      .png()
      .toBuffer(),
    m,
  );
}
async function diamondThumb(boxName, w, h) {
  const src = await crop(boxName, w, h, { sat: 1, bright: 1.05 });
  const m = svg(
    w,
    h,
    `<polygon points="${w / 2},1 ${w - 1},${h / 2} ${w / 2},${h - 1} 1,${h / 2}" fill="#fff"/>`,
  );
  const o = svg(
    w,
    h,
    `<polygon points="${w / 2},1.5 ${w - 1.5},${h / 2} ${w / 2},${h - 1.5} 1.5,${h / 2}" fill="none" stroke="#000" stroke-opacity=".85" stroke-width="2"/>`,
  );
  return mask(
    await sharp(src)
      .ensureAlpha()
      .composite([{ input: o }])
      .png()
      .toBuffer(),
    m,
  );
}
async function tracks() {
  await write('controls/track-seek.webp', await track(800, 28, 20));
  await write('controls/track-volume.webp', await track(800, 28, 20));
  const t = await (await track(600, 32, 24)).png().toBuffer();
  await write('controls/track-eq-vertical.webp', sharp(t).rotate(90));
  const fill = (w, h) => crop('seekFill', w, h, { sat: 0.95, bright: 1 });
  await write('controls/fill-seek.webp', sharp(await fill(2400, 12)));
  await write('controls/fill-volume.webp', sharp(await fill(2400, 12)));
  await write('controls/fill-eq-vertical.webp', sharp(await fill(600, 12)).rotate(90));
  await write('controls/thumb-seek.webp', await diamondThumb('thumbSeek', 36, 64));
  await write('controls/thumb-volume.webp', await diamondThumb('thumbVolume', 36, 64));
  await write('controls/thumb-eq-fader.webp', await diamondThumb('thumbEq', 56, 32));
  await write('controls/thumb-preamp.webp', await diamondThumb('thumbEq', 72, 32));
}

// ---- decor (click-through overlays) --------------------------------------
async function decor() {
  const spine = await crop('spine', 112, 1000, { sat: 0.6, bright: 0.75 });
  const feather = svg(
    112,
    1000,
    `<defs><linearGradient id="x" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".22" stop-color="#fff"/><stop offset=".78" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><linearGradient id="y" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".08" stop-color="#fff"/><stop offset=".92" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="m"><rect width="112" height="1000" fill="url(#x)"/></mask></defs><rect width="112" height="1000" fill="url(#y)" mask="url(#m)"/>`,
  );
  const featherPng = await sharp(feather).png().toBuffer();
  await write('decor/decor-exoskeleton.webp', mask(spine, featherPng));

  const core = await crop('hose', 88, 168, { sat: 0.5, bright: 0.9 });
  const coreMask = svg(
    88,
    168,
    `<defs><radialGradient id="r" cx=".5" cy=".5" r=".5"><stop offset=".6" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="88" height="168" fill="url(#r)"/>`,
  );
  await write('decor/decor-core.webp', mask(core, coreMask));

  // Bloom: alpha from the luminance of the tunnel light, radially feathered, sea-green.
  const lum = await sharp(SRC)
    .extract(rect('glow'))
    .resize(320, 320, { fit: 'fill' })
    .blur(10)
    .greyscale()
    .linear(1.4, -20)
    .composite([
      {
        input: svg(
          320,
          320,
          '<defs><radialGradient id="r"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient></defs><rect width="320" height="320" fill="url(#r)"/>',
        ),
        blend: 'multiply',
      },
    ])
    .toColourspace('b-w')
    .raw()
    .toBuffer({ resolveWithObject: true });
  await write(
    'decor/overlay-luminous-bloom.webp',
    sharp({ create: { width: 320, height: 320, channels: 3, background: '#78c8b0' } }).joinChannel(
      lum.data,
      { raw: { width: 320, height: 320, channels: 1 } },
    ),
  );

  const hoseGrey = await sharp(SRC)
    .extract(rect('hoseTexture'))
    .resize(1200, 400, { fit: 'fill' })
    .greyscale()
    .linear(0.14, 0)
    .toColourspace('b-w')
    .raw()
    .toBuffer();
  await write(
    'decor/decor-vis-grid.webp',
    sharp({ create: { width: 1200, height: 400, channels: 3, background: '#9fc9bb' } }).joinChannel(
      hoseGrey,
      { raw: { width: 1200, height: 400, channels: 1 } },
    ),
  );

  const bars = await sharp(SRC)
    .extract(rect('bars'))
    .resize(80, 20, { fit: 'fill' })
    .greyscale()
    .linear(1.5, 0)
    .toColourspace('b-w')
    .raw()
    .toBuffer();
  await write(
    'decor/decor-vis-lamps.webp',
    sharp({ create: { width: 80, height: 20, channels: 3, background: '#7fd0b0' } }).joinChannel(
      bars,
      { raw: { width: 80, height: 20, channels: 1 } },
    ),
  );
}

await backgrounds();
await panelRelief();
await frames();
await controls();
await tracks();
await decor();
console.log('biomechanical-nightmare raster art built from', SRC);
