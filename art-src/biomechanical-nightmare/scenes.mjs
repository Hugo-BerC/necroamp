import { Buffer } from 'node:buffer';
import sharp from 'sharp';
import { P, blurF, chamfer, f, grainF, lin, litEdges, rad, rng, svg } from './lib.mjs';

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
    // The etched scale and grid live in decor-vis-grid, so they follow the panel size instead of the crop.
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

// No-artwork placeholder: a monochrome emerald glyph on graphite. A hexagonal housing around a short level
// meter. Not figurative, not a face.
function bgArtworkPlaceholder() {
  const W = 512;
  const defs =
    lin('pbg', [
      [0, '#1a2121'],
      [1, '#0a0d0d'],
    ]) +
    rad(
      'halo',
      [
        [0, P.emDeep, 0.35],
        [1, P.emDeep, 0],
      ],
      0.5,
      0.5,
      0.5,
    ) +
    lin('bar', [
      [0, P.em],
      [1, P.emMid],
    ]);
  let b = `<rect width="${W}" height="${W}" fill="url(#pbg)"/>`;
  b += `<rect width="${W}" height="${W}" fill="url(#halo)"/>`;
  const cx = W / 2;
  const cy = W / 2;
  const hex = (r) =>
    'M' +
    [0, 1, 2, 3, 4, 5]
      .map((k) => {
        const a = (Math.PI / 3) * k + Math.PI / 6;
        return `${f(cx + r * Math.cos(a))} ${f(cy + r * Math.sin(a))}`;
      })
      .join('L') +
    'Z';
  b += `<path d="${hex(188)}" fill="none" stroke="${P.emDeep}" stroke-width="3" opacity="0.8"/>`;
  b += `<path d="${hex(160)}" fill="none" stroke="${P.em}" stroke-width="5" opacity="0.9"/>`;
  b += `<path d="${hex(132)}" fill="#070a0a" stroke="#000" stroke-width="3"/>`;
  const heights = [0.3, 0.55, 0.9, 0.62, 0.38];
  heights.forEach((hh, i) => {
    const h = 150 * hh;
    const x = cx - 74 + i * 30 - 8;
    b += `<rect x="${f(x)}" y="${f(cy + 52 - h)}" width="16" height="${f(h)}" rx="2" fill="url(#bar)"/>`;
  });
  b += `<path d="M${cx - 86} ${cy + 60}H${cx + 86}" stroke="${P.emDeep}" stroke-width="3"/>`;
  return svg(W, W, b, defs);
} // Soft emerald bloom placed once behind the energy cell. Static.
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

// Spine: a vertebral column with swept ribs and a clamped conduit, for the left rail. 112x1000 px (56x500 CSS).
// The vertebra axis is at x=60 so it lines up with the energy cell. The middle 240 px stay clear for the cell.
// Bone grey, one rim light from the top left, no emerald except two tiny lit points. No head, no face.
function spine() {
  const W = 112;
  const H = 1000;
  const r = rng(77);
  const defs =
    lin(
      'bone',
      [
        [0, '#5b625d'],
        [0.35, '#3a3f3c'],
        [1, '#121513'],
      ],
      0,
      0,
      1,
      0,
    ) +
    lin(
      'rib',
      [
        [0, '#444a46'],
        [1, '#171a18'],
      ],
      0,
      0,
      1,
      1,
    ) +
    lin(
      'tube',
      [
        [0, '#0d100f'],
        [0.3, '#4b5755'],
        [0.55, '#252c2b'],
        [1, '#080a0a'],
      ],
      0,
      0,
      1,
      0,
    ) +
    lin('fadeg', [
      [0, '#fff', 0],
      [0.08, '#fff', 1],
      [0.92, '#fff', 1],
      [1, '#fff', 0],
    ]) +
    `<mask id="fade"><rect width="${W}" height="${H}" fill="url(#fadeg)"/></mask>` +
    grainF('grain', 79, 0.08);
  let b = '';
  const GAP = [380, 620];
  const rows = [];
  for (let y = 30; y < H - 30; y += 30) if (y + 26 < GAP[0] || y > GAP[1]) rows.push(y);
  // Ribs first, so the column overlaps their roots. Every second vertebra carries one long swept rib.
  rows.forEach((y, i) => {
    if (i % 2 === 1) return;
    const toGap = Math.min(Math.abs(y - GAP[0]), Math.abs(y - GAP[1]));
    const len = 34 + Math.min(70, toGap * 0.22) + r() * 12;
    const dir = y < GAP[0] ? 1 : -1;
    const sx = 66;
    const sy = y + 13;
    const ex = 103 - r() * 3;
    const ey = sy + dir * len;
    const d = `M${sx} ${sy}C${f(sx + 30)} ${f(sy - dir * 4)} ${f(ex + 2)} ${f(sy + dir * len * 0.3)} ${f(ex)} ${f(ey)}`;
    b += `<path d="${d}" fill="none" stroke="#070908" stroke-width="8.4" stroke-linecap="round"/>`;
    b += `<path d="${d}" fill="none" stroke="url(#rib)" stroke-width="5" stroke-linecap="round"/>`;
    b += `<path d="${d}" fill="none" stroke="#8a928d" stroke-width="1" stroke-linecap="round" opacity="0.35" transform="translate(-1 -1)"/>`;
  });
  // Vertebrae: a tight, continuous column. Slightly varied widths, shaded as cylinders.
  b += `<rect x="55" y="${GAP[0] - 350}" width="10" height="${GAP[0] - 30 - (GAP[0] - 350)}" fill="#0c0f0d"/>`;
  b += `<rect x="55" y="${GAP[1]}" width="10" height="340" fill="#0c0f0d"/>`;
  b += `<g filter="url(#grain)">`;
  rows.forEach((y, i) => {
    const w = 26 + 5 * Math.sin(i * 0.9) + r() * 2;
    const x = 60 - w / 2;
    b += `<rect x="${f(x - 1.5)}" y="${y - 1.5}" width="${f(w + 3)}" height="29" rx="9" fill="#050706"/>`;
    b += `<rect x="${f(x)}" y="${y}" width="${f(w)}" height="26" rx="8" fill="url(#bone)"/>`;
    b += `<rect x="${f(x + 3)}" y="${y + 3}" width="${f(w * 0.3)}" height="2" rx="1" fill="#9aa39d" opacity="0.45"/>`;
  });
  b += `</g>`; // Conduit along the left edge, clamped, with a branch into the column.
  b += `<rect x="9" y="0" width="16" height="${H}" rx="8" fill="#050706"/>`;
  b += `<rect x="11" y="0" width="12" height="${H}" rx="6" fill="url(#tube)"/>`;
  for (const [y, lit] of [
    [84, true],
    [196, false],
    [336, false],
    [660, false],
    [790, true],
    [930, false],
  ]) {
    b += `<rect x="6" y="${y}" width="22" height="9" rx="2.5" fill="#1d2322" stroke="#050706" stroke-width="1.6"/>`;
    b += `<rect x="7" y="${y + 1}" width="20" height="1.4" fill="${P.edge}" opacity="0.7"/>`;
    b += `<rect x="${lit ? 15 : 29}" y="${y + 3}" width="3" height="3" fill="${lit ? P.em : '#0d1c17'}"/>`;
  }
  for (const y of [140, 722]) {
    b += `<rect x="24" y="${y}" width="22" height="8" rx="4" fill="#050706"/>`;
    b += `<rect x="24" y="${y + 1}" width="22" height="6" rx="3" fill="url(#tube)" transform="rotate(0)"/>`;
  }
  return svg(W, H, `<g mask="url(#fade)">${b}</g>`, defs);
}
// Spectrum scale: etched dB lines, frequency divisions and edge ticks, stretched over the spectrum panel.
// Transparent, static. 1200x400 px.
function visGrid() {
  const W = 1200;
  const H = 400;
  let b = '';
  for (const k of [0.2, 0.4, 0.6, 0.8])
    b += `<rect y="${Math.round(H * k)}" width="${W}" height="1.6" fill="${P.pale}" opacity="0.13"/>`;
  for (let i = 1; i < 8; i++)
    b += `<rect x="${Math.round((W * i) / 8)}" width="1.6" height="${H}" fill="${P.pale}" opacity="0.08"/>`;
  for (let i = 1; i < 10; i++) {
    const y = Math.round((H * i) / 10);
    const major = i % 2 === 0;
    const len = major ? 28 : 14;
    b += `<rect x="0" y="${y - 1}" width="${len}" height="2.4" fill="${P.pale}" opacity="${major ? 0.7 : 0.45}"/>`;
    b += `<rect x="${W - len}" y="${y - 1}" width="${len}" height="2.4" fill="${P.pale}" opacity="${major ? 0.7 : 0.45}"/>`;
  }
  return svg(W, H, b);
}
// Four ambient status lamps for the spectrum bezel. 80x20 px (40x10 CSS).
function visLamps() {
  const defs = blurF('g', 2);
  let b = '';
  [true, false, true, false].forEach((on, i) => {
    const x = 6 + i * 18;
    if (on)
      b += `<rect x="${x}" y="4" width="12" height="12" rx="2" fill="${P.em}" opacity="0.55" filter="url(#g)"/>`;
    b += `<rect x="${x}" y="4" width="12" height="12" rx="2" fill="${on ? P.em : '#0d1c17'}" stroke="#050808" stroke-width="1.4"/>`;
    if (on) b += `<rect x="${x + 2}" y="6" width="5" height="2" fill="${P.emPale}" opacity="0.8"/>`;
  });
  return svg(80, 20, b, defs);
}
export const SCENES = {
  'bg-app': bgApp(),
  'bg-titlebar': bgTitlebar(),
  'bg-visualizer': bgVisualizer(),
  'bg-artwork-placeholder': () => bgArtworkPlaceholder(),
  'overlay-luminous-bloom': () => bloom(),
  'decor-core': () => core(),
  'decor-exoskeleton': () => spine(),
  'decor-vis-grid': () => visGrid(),
  'decor-vis-lamps': () => visLamps(),
};
