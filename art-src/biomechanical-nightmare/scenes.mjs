import { Buffer } from 'node:buffer';
import sharp from 'sharp';
import { P, blurF, chamfer, f, lin, litEdges, rad, rng, svg } from './lib.mjs';

// Backgrounds and decor. Sources are either an SVG string or an async function returning a PNG buffer
// (the brushed-titanium slab needs pixel operations that SVG cannot express).

// Streaks along x: low-resolution noise stretched horizontally. Returns a gray PNG whose values sit in
// [0, ~mean*2] so it can be added over a dark base without lightening it much (blend "add").
async function streaks(W, H, seed, stretch, mean, std) {
  const r = rng(seed);
  const w = Math.max(2, Math.round(W / stretch));
  const raw = Buffer.alloc(w * H);
  for (let i = 0; i < raw.length; i++) raw[i] = Math.floor(r() * 256);
  // Uniform noise has std 74 and mean 128. Resize smooths it, so measure rather than guess: scale to the target.
  const a = std / 74;
  return sharp(raw, { raw: { width: w, height: H, channels: 1 } })
    .resize(W, H, { fit: 'fill', kernel: 'cubic' })
    .linear(a, mean - 128 * a)
    .png()
    .toBuffer();
}

async function fineGrain(W, H, seed, mean, std) {
  const r = rng(seed);
  const raw = Buffer.alloc(W * H);
  for (let i = 0; i < raw.length; i++) raw[i] = Math.floor(r() * 256);
  const a = std / 74;
  return sharp(raw, { raw: { width: W, height: H, channels: 1 } })
    .linear(a, mean - 128 * a)
    .png()
    .toBuffer();
}

// Brushed blackened titanium slab. Lit softly from the top left, deep vignette, grain along one axis only.
function slabBase(W, H, { glowX = 0.06, glowY = 0.94 } = {}) {
  const defs =
    lin(
      'base',
      [
        [0, '#1b2222'],
        [0.45, '#101515'],
        [1, '#070909'],
      ],
      0,
      0,
      1,
      1,
    ) +
    rad(
      'sheen',
      [
        [0, '#7c908e', 0.1],
        [1, '#7c908e', 0],
      ],
      0.22,
      0.16,
      0.55,
    ) +
    rad(
      'vig',
      [
        [0.55, '#000', 0],
        [1, '#000', 0.62],
      ],
      0.5,
      0.5,
      0.78,
    ) +
    rad(
      'amb',
      [
        [0, P.emDeep, 0.2],
        [1, P.emDeep, 0],
      ],
      glowX,
      glowY,
      0.32,
    );
  const body =
    `<rect width="${W}" height="${H}" fill="url(#base)"/>` +
    `<rect width="${W}" height="${H}" fill="url(#sheen)"/>` +
    `<rect width="${W}" height="${H}" fill="url(#amb)"/>` +
    `<rect width="${W}" height="${H}" fill="url(#vig)"/>`;
  return Buffer.from(svg(W, H, body, defs));
}

async function brushed(W, H, seed, opts = {}) {
  const base = await sharp(slabBase(W, H, opts.light))
    .png()
    .toBuffer();
  const layers = [
    { input: await streaks(W, H, seed, 56, 6, 5), blend: 'add' },
    { input: await streaks(W, H, seed + 1, 14, 3, 3.2), blend: 'add' },
    { input: await fineGrain(W, H, seed + 2, 1.5, 2.2), blend: 'add' },
  ];
  let img = sharp(base).composite(layers);
  if (opts.over) img = sharp(await img.png().toBuffer()).composite([{ input: opts.over }]);
  return img.png().toBuffer();
}

function bgApp() {
  return () => brushed(2400, 1600, 101);
}

// Title bar strip: calm brushed bar with a bevel. The ends stay quiet for the title and window keys.
function bgTitlebar() {
  return async () => {
    const W = 2400;
    const H = 68;
    const defs = lin('bar', [
      [0, '#212929'],
      [0.5, '#141919'],
      [1, '#0b0e0e'],
    ]);
    let b = `<rect width="${W}" height="${H}" fill="url(#bar)"/>`;
    b += `<rect y="0" width="${W}" height="2" fill="${P.edge}" opacity="0.55"/>`;
    b += `<rect y="${H - 2}" width="${W}" height="2" fill="#000"/>`;
    b += `<rect y="${H - 4}" width="${W}" height="1.4" fill="${P.titanium}" opacity="0.8"/>`;
    const base = await sharp(Buffer.from(svg(W, H, b, defs)))
      .png()
      .toBuffer();
    return sharp(base)
      .composite([
        { input: await streaks(W, H, 7, 70, 5, 4), blend: 'add' },
        { input: await fineGrain(W, H, 8, 1.5, 2), blend: 'add' },
      ])
      .png()
      .toBuffer();
  };
}

// Spectrum glass: deep black, a faint etched grid, a low emerald haze at the base, inner shadow on three sides.
function bgVisualizer() {
  return async () => {
    const W = 1200;
    const H = 400;
    const defs =
      lin('glass', [
        [0, '#030505'],
        [0.7, '#050909'],
        [1, '#08130f'],
      ]) +
      lin('top', [
        [0, '#000', 0.7],
        [1, '#000', 0],
      ]) +
      lin(
        'side',
        [
          [0, '#000', 0.6],
          [1, '#000', 0],
        ],
        0,
        0,
        1,
        0,
      ) +
      lin(
        'sider',
        [
          [0, '#000', 0],
          [1, '#000', 0.6],
        ],
        0,
        0,
        1,
        0,
      ) +
      rad(
        'haze',
        [
          [0, P.emDeep, 0.3],
          [1, P.emDeep, 0],
        ],
        0.5,
        1.05,
        0.7,
      );
    let b = `<rect width="${W}" height="${H}" fill="url(#glass)"/>`;
    b += `<rect width="${W}" height="${H}" fill="url(#haze)"/>`;
    // Etched dB lines and frequency divisions. Static, so they cost nothing per frame.
    for (const k of [0.2, 0.4, 0.6, 0.8]) {
      const y = Math.round(H * k);
      b += `<rect y="${y}" width="${W}" height="1.4" fill="${P.pale}" opacity="0.07"/>`;
    }
    for (let i = 1; i < 8; i++) {
      const x = Math.round((W * i) / 8);
      b += `<rect x="${x}" width="1.4" height="${H}" fill="${P.pale}" opacity="0.045"/>`;
    }
    b += `<rect width="${W}" height="70" fill="url(#top)"/>`;
    b += `<rect width="50" height="${H}" fill="url(#side)"/>`;
    b += `<rect x="${W - 50}" width="50" height="${H}" fill="url(#sider)"/>`;
    const base = await sharp(Buffer.from(svg(W, H, b, defs)))
      .png()
      .toBuffer();
    return sharp(base)
      .composite([{ input: await fineGrain(W, H, 12, 1.2, 1.8), blend: 'add' }])
      .png()
      .toBuffer();
  };
}

// No-artwork placeholder: a quiet level meter mark. Not figurative, not a face.
function bgArtworkPlaceholder() {
  const W = 512;
  const heights = [
    0.18, 0.3, 0.46, 0.34, 0.6, 0.78, 0.5, 0.92, 0.64, 0.42, 0.7, 0.36, 0.52, 0.26, 0.16,
  ];
  const defs =
    lin('pbg', [
      [0, '#12181a'],
      [1, '#080b0b'],
    ]) +
    lin('bar', [
      [0, P.edge],
      [1, '#232b2b'],
    ]) +
    lin('lit', [
      [0, P.emDeep],
      [1, '#0a3326'],
    ]);
  let b = `<rect width="${W}" height="${W}" fill="url(#pbg)"/>`;
  const bw = 16;
  const gap = 8;
  const total = heights.length * bw + (heights.length - 1) * gap;
  const x0 = (W - total) / 2;
  heights.forEach((hh, i) => {
    const h = 200 * hh + 12;
    const x = x0 + i * (bw + gap);
    b += `<rect x="${f(x)}" y="${f(W / 2 - h / 2)}" width="${bw}" height="${f(h)}" rx="2" fill="${i === 7 ? 'url(#lit)' : 'url(#bar)'}" opacity="${i === 7 ? 1 : 0.75}"/>`;
  });
  b += `<path d="M0 ${W - 1}H${W}" stroke="#000" stroke-width="2"/>`;
  return svg(W, W, b, defs);
}

// Soft emerald bloom placed once behind the energy cell. Static.
function bloom() {
  const defs = rad('b', [
    [0, P.em, 0.5],
    [0.35, P.emDeep, 0.22],
    [1, P.emDeep, 0],
  ]);
  return svg(320, 320, `<rect width="320" height="320" fill="url(#b)"/>`, defs);
}

// Energy cell: a recessed machined cavity holding a lit capsule with three clamps. Abstract, vertical,
// not symmetric about a face-like axis (no eyes, no mouth). 88x168 px (44x84 CSS).
function core() {
  const W = 88;
  const H = 168;
  const defs =
    lin('cav', [
      [0, '#020404'],
      [1, '#0a0e0e'],
    ]) +
    lin(
      'cell',
      [
        [0, P.emDeep],
        [0.3, P.em],
        [0.5, P.emPale],
        [0.72, P.em],
        [1, P.emDeep],
      ],
      0,
      0,
      1,
      0,
    ) +
    lin('clamp', [
      [0, '#3a4443'],
      [0.5, '#1a2121'],
      [1, '#0d1111'],
    ]) +
    blurF('glow', 5) +
    blurF('soft', 1.4);
  let b = `<path d="${chamfer(3, 3, W - 6, H - 6, 12)}" fill="#1a2121" stroke="#000" stroke-width="2"/>`;
  const e = litEdges(4.5, 4.5, W - 9, H - 9, 11);
  b += `<path d="${e.light}" fill="none" stroke="${P.edge}" stroke-width="1.6" opacity="0.9"/>`;
  b += `<path d="${chamfer(10, 10, W - 20, H - 20, 8)}" fill="url(#cav)" stroke="#000" stroke-width="1.6"/>`;
  b += `<path d="M12 ${H - 11}H${W - 12}" stroke="${P.titanium}" stroke-width="1.2" opacity="0.7"/>`;
  // Capsule
  const cx = 28;
  const cw = 32;
  const ct = 22;
  const ch = H - 44;
  b += `<rect x="${cx - 3}" y="${ct}" width="${cw + 6}" height="${ch}" rx="${(cw + 6) / 2}" fill="${P.em}" opacity="0.4" filter="url(#glow)"/>`;
  b += `<rect x="${cx}" y="${ct}" width="${cw}" height="${ch}" rx="${cw / 2}" fill="url(#cell)"/>`;
  b += `<rect x="${cx + cw * 0.28}" y="${ct + 8}" width="2.2" height="${ch - 16}" rx="1" fill="#fff" opacity="0.55"/>`;
  // Clamps, unequal spacing so the part does not read as a face or a repeating pattern.
  for (const y of [ct + 26, ct + 74, ct + 94]) {
    b += `<rect x="${cx - 6}" y="${y}" width="${cw + 12}" height="9" rx="2" fill="url(#clamp)" stroke="#050707" stroke-width="1.2"/>`;
    b += `<rect x="${cx - 5}" y="${y + 0.8}" width="${cw + 10}" height="1.4" fill="${P.edge}" opacity="0.8"/>`;
  }
  // Status lamps, asymmetric: one lit, two dark.
  b += `<rect x="${W - 16}" y="30" width="4" height="4" rx="1" fill="${P.em}"/>`;
  b += `<rect x="${W - 16}" y="40" width="4" height="4" rx="1" fill="#0d1c17"/>`;
  b += `<rect x="${W - 16}" y="50" width="4" height="4" rx="1" fill="#0d1c17"/>`;
  return svg(W, H, b, defs);
}

export const SCENES = {
  'bg-app': bgApp(),
  'bg-titlebar': bgTitlebar(),
  'bg-visualizer': bgVisualizer(),
  'bg-artwork-placeholder': () => bgArtworkPlaceholder(),
  'overlay-luminous-bloom': () => bloom(),
  'decor-core': () => core(),
};
