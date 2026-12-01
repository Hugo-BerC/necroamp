// Shared helpers for the Biomechanical Nightmare artwork sources.
// Every shape here is an original invention. The SVG strings are rendered to WebP by scripts/build-biomech-art.mjs.

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const f = (n) => Math.round(n * 100) / 100;

export const C = {
  void: '#020707',
  teal0: '#040c0c',
  teal1: '#0a1a1a',
  teal2: '#14302e',
  gun0: '#050909',
  gun1: '#141d1e',
  gun2: '#25312f',
  gun3: '#3a4a49',
  bone0: '#4e5c58',
  bone1: '#8f9f99',
  bone2: '#c4d0cb',
  bone3: '#e8f0ec',
  green: '#4fbf8f',
  glow: '#6fe0b0',
  pale: '#dffbee',
  deep: '#1f5e4b',
};

export function svg(w, h, body, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`;
}

export function lin(id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) {
  const s = stops
    .map(
      ([o, c, a]) =>
        `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`,
    )
    .join('');
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${s}</linearGradient>`;
}

export function rad(id, stops, cx = 0.5, cy = 0.5, r = 0.5, fx, fy) {
  const s = stops
    .map(
      ([o, c, a]) =>
        `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`,
    )
    .join('');
  const focal = fx === undefined ? '' : ` fx="${fx}" fy="${fy}"`;
  return `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"${focal}>${s}</radialGradient>`;
}

// Common surface gradients, referenced by id from the sources.
export const GRADS = [
  lin('gm', [
    [0, '#050a0a'],
    [0.14, '#1b2627'],
    [0.5, '#2f3d3e'],
    [0.86, '#18221f'],
    [1, '#040808'],
  ]),
  lin('tb', [
    [0, '#050808'],
    [0.12, '#2a3738'],
    [0.3, '#b8c8c2'],
    [0.38, '#eef6f2'],
    [0.5, '#7d908b'],
    [0.75, '#2d3b3c'],
    [1, '#040707'],
  ]),
  lin('tbd', [
    [0, '#040707'],
    [0.14, '#1c2728'],
    [0.32, '#70837e'],
    [0.4, '#b4c4be'],
    [0.55, '#48595a'],
    [0.8, '#182223'],
    [1, '#030606'],
  ]),
  lin(
    'bn',
    [
      [0, '#141c1c'],
      [0.18, '#8a9a94'],
      [0.45, '#e6eee9'],
      [0.78, '#7a8a85'],
      [1, '#121a1a'],
    ],
    0,
    0,
    1,
    0,
  ),
  lin('bnv', [
    [0, '#1b2524'],
    [0.2, '#a9b8b2'],
    [0.42, '#f0f7f3'],
    [0.75, '#7a8984'],
    [1, '#141b1b'],
  ]),
  lin('sh', [
    [0, '#000', 0],
    [1, '#000', 0.75],
  ]),
  rad(
    'ball',
    [
      [0, '#f2f8f5'],
      [0.35, '#b6c5bf'],
      [0.75, '#56655f'],
      [1, '#0d1313'],
    ],
    0.5,
    0.5,
    0.5,
    0.34,
    0.3,
  ),
  rad('well', [
    [0, '#010404'],
    [0.7, '#07100f'],
    [1, '#162523'],
  ]),
  rad(
    'lit',
    [
      [0, '#e9fff4'],
      [0.3, '#8ff0c4'],
      [0.65, '#2f9d78'],
      [1, '#0b3a2d'],
    ],
    0.5,
    0.5,
    0.5,
    0.42,
    0.36,
  ),
  rad('ember', [
    [0, '#b9ffe0', 0.95],
    [0.4, '#4fbf8f', 0.7],
    [1, '#4fbf8f', 0],
  ]),
];

// Relief, wet specular sheen and a fixed-seed grain, applied to a whole group.
export function fx(
  id,
  { blur = 1.8, scale = 4, spec = 0.9, exp = 22, grain = 0.22, seed = 11, freq = 0.8 } = {},
) {
  return `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceAlpha" stdDeviation="${blur}" result="b"/>
<feSpecularLighting in="b" surfaceScale="${scale}" specularConstant="${spec}" specularExponent="${exp}" lighting-color="#d6f2e6" result="s"><feDistantLight azimuth="235" elevation="52"/></feSpecularLighting>
<feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/>
<feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="${seed}" result="n"/>
<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${grain * 2.2} 0 0 0 ${-grain * 0.6}" result="g"/>
<feComposite in="g" in2="SourceAlpha" operator="in" result="g2"/>
<feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k1="0" k2="1" k3="0.5" k4="0" result="m"/>
<feMerge><feMergeNode in="m"/><feMergeNode in="g2"/></feMerge>
</filter>`;
}

export const blurF = (id, sd) =>
  `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;

// A tube along path d drawn as stacked strokes, so a curved path reads as a lit cylinder.
export function tube(
  d,
  w,
  {
    dark = '#050909',
    mid = '#2b3a3b',
    hi = '#9fb0aa',
    spec = '#f2faf6',
    rings = 0,
    ringColor = '#030606',
  } = {},
) {
  let o = `<path d="${d}" fill="none" stroke="${dark}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  o += `<path d="${d}" fill="none" stroke="${mid}" stroke-width="${f(w * 0.78)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  o += `<path d="${d}" transform="translate(${f(-w * 0.1)} ${f(-w * 0.12)})" fill="none" stroke="${hi}" stroke-width="${f(w * 0.36)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"/>`;
  o += `<path d="${d}" transform="translate(${f(-w * 0.16)} ${f(-w * 0.2)})" fill="none" stroke="${spec}" stroke-width="${f(Math.max(1, w * 0.1))}" stroke-linecap="round" stroke-linejoin="round" opacity="0.7"/>`;
  if (rings > 0) {
    o += `<path d="${d}" fill="none" stroke="${ringColor}" stroke-width="${f(w * 1.02)}" stroke-dasharray="${f(rings * 0.28)} ${f(rings * 0.72)}" opacity="0.7"/>`;
  }
  return o;
}
