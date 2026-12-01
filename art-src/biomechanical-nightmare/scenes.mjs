import { C, GRADS, blurF, f, fx, lin, rad, rng, svg, tube } from './lib.mjs';

const GRAIN = (id, seed, op, freq = 0.85) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="${seed}" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -0.55"/></filter>`;

// Receding ribbed-arch tunnel, vanishing at (vx, vy), growing to pale green-white light.
function tunnel(vx, vy, R, N, k, strokeBase) {
  let o = '';
  for (let i = 0; i < N; i++) {
    const s = Math.pow(k, i);
    const t = i / (N - 1);
    const hw = R * s;
    const ya = vy - R * 0.42 * s;
    const yb = vy + R * 0.3 * s;
    const fillC = mix('#02090a', '#12342e', Math.pow(t, 1.6));
    const strokeC = mix(strokeBase, '#a9dccb', Math.pow(t, 2.2));
    const d = `M${f(vx - hw)} ${f(yb)} V${f(ya)} A${f(hw)} ${f(hw)} 0 0 1 ${f(vx + hw)} ${f(ya)} V${f(yb)}Z`;
    o += `<path d="${d}" fill="${fillC}" stroke="${strokeC}" stroke-width="${f(Math.max(3, 70 * s * (R / 1400)))}" stroke-linejoin="round"/>`;
    o += `<path d="${d}" fill="none" stroke="#000" stroke-width="${f(Math.max(1, 10 * s * (R / 1400)))}" opacity="0.55" transform="translate(0 ${f(8 * s)})"/>`;
    // rib teeth along the arch
    if (i < N - 3) {
      for (let a = 0; a < 9; a++) {
        const ang = Math.PI + ((a + 0.5) / 9) * Math.PI;
        const px = vx + Math.cos(ang) * hw * 0.93;
        const py = ya + Math.sin(ang) * hw * 0.93;
        o += `<circle cx="${f(px)}" cy="${f(py)}" r="${f(Math.max(1.5, 7 * s * (R / 1400)))}" fill="${mix(strokeBase, '#d6eee4', t)}" opacity="0.7"/>`;
      }
    }
  }
  return o;
}

function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a);
  const y = p(b);
  return (
    '#' +
    x
      .map((v, i) =>
        Math.round(v + (y[i] - v) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

function pipes(w, h, seed, n, opacity) {
  const r = rng(seed);
  let o = `<g opacity="${opacity}">`;
  for (let i = 0; i < n; i++) {
    const horiz = r() < 0.5;
    const th = 10 + r() * 38;
    const a = r() * (horiz ? h : w);
    const b = a + (r() - 0.5) * 300;
    const c1 = r() * (horiz ? w : h);
    const d = horiz
      ? `M-40 ${f(a)} C${f(c1)} ${f(a + (r() - 0.5) * 240)} ${f(w - c1)} ${f(b)} ${w + 40} ${f(b)}`
      : `M${f(a)} -40 C${f(a + (r() - 0.5) * 240)} ${f(c1)} ${f(b)} ${f(h - c1)} ${f(b)} ${h + 40}`;
    o += tube(d, th, {
      dark: '#020606',
      mid: '#123330',
      hi: '#3f7a6e',
      spec: '#8fd0bd',
      rings: r() < 0.5 ? 14 : 0,
      ringColor: '#010404',
    });
  }
  return o + '</g>';
}

export function bgApp() {
  const W = 2400;
  const H = 1600;
  const body = `<rect width="${W}" height="${H}" fill="#030a0a"/>
${pipes(W, H, 101, 40, 0.95)}
<g opacity="0.92">${tunnel(1200, 1060, 1500, 17, 0.8, '#44605c')}</g>
<ellipse cx="1200" cy="1290" rx="760" ry="300" fill="url(#lightA)"/>
<ellipse cx="1200" cy="1330" rx="220" ry="90" fill="#effff8" opacity="0.8" filter="url(#b30)"/>
<rect y="${H - 260}" width="${W}" height="260" fill="url(#floor)"/>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
<rect width="${W}" height="${H}" filter="url(#gr)" opacity="0.5"/>`;
  const defs =
    GRADS.join('') +
    blurF('b30', 40) +
    GRAIN('gr', 5, 1) +
    rad('lightA', [
      [0, '#d9fbe9', 0.9],
      [0.3, '#5fcfa0', 0.55],
      [0.7, '#14503f', 0.3],
      [1, '#14503f', 0],
    ]) +
    lin('floor', [
      [0, '#020606', 0],
      [1, '#020606', 0.8],
    ]) +
    rad(
      'vig',
      [
        [0.45, '#000', 0],
        [1, '#000', 0.82],
      ],
      0.5,
      0.5,
      0.75,
    );
  return svg(W, H, body, defs);
}

export function bgVisualizer() {
  const W = 1200;
  const H = 400;
  const body = `<rect width="${W}" height="${H}" fill="#020808"/>
${pipes(W, H, 202, 8, 0.4)}
<g opacity="0.95">${tunnel(600, 300, 560, 15, 0.78, '#243836')}</g>
<ellipse cx="600" cy="360" rx="420" ry="120" fill="url(#lightA)"/>
<ellipse cx="600" cy="372" rx="110" ry="34" fill="#effff8" opacity="0.7" filter="url(#b20)"/>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
<rect width="${W}" height="${H}" filter="url(#gr)" opacity="0.45"/>`;
  const defs =
    GRADS.join('') +
    blurF('b20', 18) +
    GRAIN('gr', 6, 1) +
    rad('lightA', [
      [0, '#d9fbe9', 0.85],
      [0.35, '#5fcfa0', 0.5],
      [1, '#14503f', 0],
    ]) +
    rad(
      'vig',
      [
        [0.5, '#000', 0],
        [1, '#000', 0.7],
      ],
      0.5,
      0.5,
      0.75,
    );
  return svg(W, H, body, defs);
}

export function bgTitlebar() {
  const W = 2400;
  const H = 76;
  let b = `<rect width="${W}" height="${H}" fill="url(#gm)"/>`;
  const r = rng(77);
  b += tube(`M-20 38 H${W + 20}`, 24, {
    dark: '#020606',
    mid: '#16201f',
    hi: '#4d605b',
    spec: '#a9bdb6',
  });
  for (let x = 38; x < W; x += 76) {
    const hh = 52 + r() * 8;
    b += `<rect x="${x - 15}" y="${38 - hh / 2}" width="30" height="${f(hh)}" rx="11" fill="url(#bn)" stroke="#050909" stroke-width="2" opacity="0.82"/>`;
    b += `<ellipse cx="${x}" cy="38" rx="4.5" ry="14" fill="#030707"/>`;
    b += `<ellipse cx="${x - 5}" cy="22" rx="4" ry="2.4" fill="#fff" opacity="0.5"/>`;
    b += `<path d="M${x + 15} 30 Q${x + 38} ${12 + r() * 6} ${x + 61} 30" fill="none" stroke="#0a1010" stroke-width="3"/><path d="M${x + 15} 30 Q${x + 38} ${12 + r() * 6} ${x + 61} 30" fill="none" stroke="#6c7e79" stroke-width="1.1" opacity="0.8"/>`;
    b += `<path d="M${x + 15} 47 Q${x + 38} ${64 - r() * 6} ${x + 61} 47" fill="none" stroke="#0a1010" stroke-width="3"/>`;
    if (r() < 0.25) b += `<circle cx="${x}" cy="38" r="2.2" fill="${C.green}" opacity="0.75"/>`;
  }
  b += `<rect width="${W}" height="${H}" fill="url(#shadeL)"/>`;
  b += `<rect y="${H - 5}" width="${W}" height="5" fill="#000" opacity="0.5"/><rect y="${H - 2}" width="${W}" height="2" fill="${C.deep}"/>`;
  b += `<rect width="${W}" height="${H}" filter="url(#gr)" opacity="0.4"/>`;
  return svg(
    W,
    H,
    b,
    GRADS.join('') +
      GRAIN('gr', 8, 1) +
      lin(
        'shadeL',
        [
          [0, '#000', 0.82],
          [0.35, '#000', 0.5],
          [1, '#000', 0.15],
        ],
        0,
        0,
        1,
        0,
      ),
  );
}

export function bgArtworkPlaceholder() {
  let b = `<rect width="512" height="512" fill="url(#bgp)"/>`;
  // curled embryonic sigil
  b += `<path d="M256 150 C340 150 370 240 320 300 C280 350 200 330 195 270 C192 225 235 205 262 225 C282 240 275 270 255 272" fill="none" stroke="${C.green}" stroke-width="6" stroke-linecap="round" opacity="0.55" filter="url(#b3)"/>`;
  b += `<path d="M256 150 C340 150 370 240 320 300 C280 350 200 330 195 270 C192 225 235 205 262 225 C282 240 275 270 255 272" fill="none" stroke="#bff5dc" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>`;
  b += `<circle cx="256" cy="148" r="16" fill="none" stroke="#bff5dc" stroke-width="1.6" opacity="0.7"/><circle cx="256" cy="148" r="5" fill="${C.glow}" opacity="0.9"/>`;
  const r = rng(61);
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2;
    const l = 150 + r() * 90;
    b += `<path d="M256 260 Q${f(256 + Math.cos(a) * l * 0.5 + 20)} ${f(260 + Math.sin(a) * l * 0.5 - 20)} ${f(256 + Math.cos(a) * l)} ${f(260 + Math.sin(a) * l)}" fill="none" stroke="${C.green}" stroke-width="1.3" opacity="0.22"/>`;
  }
  b += `<rect width="512" height="512" fill="url(#vg)"/><rect width="512" height="512" filter="url(#gr)" opacity="0.5"/>`;
  return svg(
    512,
    512,
    b,
    rad('bgp', [
      [0, '#0f2d28'],
      [1, '#020808'],
    ]) +
      blurF('b3', 5) +
      GRAIN('gr', 9, 1) +
      rad(
        'vg',
        [
          [0.4, '#000', 0],
          [1, '#000', 0.75],
        ],
        0.5,
        0.5,
        0.7,
      ),
  );
}

// Seamless materials, 512x512.
export function matBone() {
  const body = `<rect width="512" height="512" filter="url(#m)"/>`;
  const defs = `<filter id="m" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="4" seed="3" stitchTiles="stitch" result="n"/>
<feColorMatrix in="n" type="matrix" values="0.55 0 0 0 0.06  0.6 0 0 0 0.09  0.55 0 0 0 0.08  0 0 0 0 1" result="c"/>
<feTurbulence type="turbulence" baseFrequency="0.03" numOctaves="3" seed="8" stitchTiles="stitch" result="v"/>
<feColorMatrix in="v" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.6 0 0 0 1.05" result="veins"/>
<feDiffuseLighting in="n" surfaceScale="9" diffuseConstant="1.15" lighting-color="#fff" result="l"><feDistantLight azimuth="225" elevation="50"/></feDiffuseLighting>
<feComposite in="c" in2="l" operator="arithmetic" k1="1.35" k2="0" k3="0" k4="0" result="lit"/>
<feMerge><feMergeNode in="lit"/><feMergeNode in="veins"/></feMerge></filter>`;
  return svg(512, 512, body, defs);
}

export function matRibbed() {
  let b = `<rect width="512" height="512" fill="#0f1819"/>`;
  for (let y = 0; y < 512; y += 32) {
    b += `<rect y="${y}" width="512" height="32" fill="url(#rib)"/>`;
    b += `<rect y="${y}" width="512" height="3" fill="#000" opacity="0.7"/>`;
  }
  for (const x of [0, 128, 256, 384]) {
    b += `<rect x="${x + 56}" width="16" height="512" fill="url(#cond)" opacity="0.8"/>`;
    for (let y = 16; y < 512; y += 64)
      b += `<circle cx="${x + 64}" cy="${y}" r="3.2" fill="#9db0a9" stroke="#030606" stroke-width="1"/>`;
  }
  b += `<rect width="512" height="512" filter="url(#gr)" opacity="0.55"/>`;
  return svg(
    512,
    512,
    b,
    lin('rib', [
      [0, '#050a0a'],
      [0.18, '#26393a'],
      [0.38, '#5a706b'],
      [0.55, '#2a3b3b'],
      [1, '#080e0e'],
    ]) +
      lin(
        'cond',
        [
          [0, '#020505'],
          [0.4, '#6e837e'],
          [1, '#020505'],
        ],
        0,
        0,
        1,
        0,
      ) +
      GRAIN('gr', 12, 1),
  );
}

export function matMembrane() {
  const body = `<rect width="512" height="512" filter="url(#m)"/>`;
  const defs = `<filter id="m" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="4" seed="21" stitchTiles="stitch" result="n"/>
<feColorMatrix in="n" type="matrix" values="0.1 0 0 0 0.015  0.28 0 0 0 0.04  0.26 0 0 0 0.04  0 0 0 0 1" result="c"/>
<feTurbulence type="turbulence" baseFrequency="0.022" numOctaves="2" seed="4" stitchTiles="stitch" result="v"/>
<feColorMatrix in="v" type="matrix" values="0 0 0 0 0.31  0 0 0 0 0.75  0 0 0 0 0.56  -3.2 0 0 0 1.22" result="veins"/>
<feComponentTransfer in="veins" result="veins2"><feFuncA type="linear" slope="0.35"/></feComponentTransfer>
<feDiffuseLighting in="n" surfaceScale="7" diffuseConstant="1.3" lighting-color="#cfe" result="l"><feDistantLight azimuth="235" elevation="48"/></feDiffuseLighting>
<feComposite in="c" in2="l" operator="arithmetic" k1="1.5" k2="0" k3="0" k4="0" result="lit"/>
<feMerge><feMergeNode in="lit"/><feMergeNode in="veins2"/></feMerge></filter>`;
  return svg(512, 512, body, defs);
}

// Decoration
function half(body) {
  return `<g id="h">${body}</g><use href="#h" transform="translate(472 0) scale(-1 1)"/>`;
}

export function decorTop() {
  const W = 472;
  const H = 108;
  let h = '';
  // antennae sweeping out along the top edge
  h += tube('M292 40 C336 30 372 42 408 20 C428 8 446 14 464 4', 9, {
    mid: '#27373a',
    hi: '#8fa59e',
  });
  h += tube('M300 72 C346 84 384 70 424 92', 6, { mid: '#27373a', hi: '#8fa59e' });
  h += `<circle cx="464" cy="4" r="4.5" fill="${C.green}" opacity="0.9"/>`;
  h += `<path d="M262 80 L252 104 L274 88Z" fill="url(#bnv)" stroke="#050909" stroke-width="1.4"/>`;
  h += `<path d="M236 24 C262 22 290 36 298 58 C302 72 294 82 278 85 L262 81 Q250 92 245 101 L236 107Z" fill="url(#bnv)" stroke="#050909" stroke-width="2"/>`;
  h += `<path d="M240 34 C262 32 282 42 290 58" fill="none" stroke="#0a1010" stroke-width="2" opacity="0.7"/>`;
  h += `<path d="M246 46 L292 50 M248 62 L288 70" fill="none" stroke="#0a1010" stroke-width="1.6" opacity="0.6"/>`;
  h += `<path d="M251 54 Q270 43 288 57 Q270 68 251 54Z" fill="#010404" stroke="#0a1010" stroke-width="1.4"/>`;
  h += `<ellipse cx="269" cy="55" rx="10" ry="5" fill="url(#lit)" opacity="0.85"/>`;
  h += `<ellipse cx="265" cy="52" rx="3.5" ry="1.6" fill="#fff" opacity="0.9"/>`;
  h += `<ellipse cx="262" cy="32" rx="14" ry="3" fill="#fff" opacity="0.5" transform="rotate(-12 262 32)"/>`;
  const glow = `<ellipse cx="269" cy="55" rx="24" ry="14" fill="url(#ember)" opacity="0.55"/><ellipse cx="${W - 269}" cy="55" rx="24" ry="14" fill="url(#ember)" opacity="0.55"/>`;
  let spine = '';
  for (let y = -4; y < 34; y += 12)
    spine += `<rect x="224" y="${y}" width="24" height="10" rx="4" fill="url(#bn)" stroke="#050909" stroke-width="1.4"/>`;
  const body =
    glow +
    `<g filter="url(#fx)">${half(h)}${spine}<path d="M236 26 V108" stroke="#0a1010" stroke-width="1.6" opacity="0.6"/></g>`;
  return svg(
    W,
    H,
    body,
    GRADS.join('') + fx('fx', { blur: 1.5, scale: 3.6, grain: 0.18, seed: 51, freq: 0.8 }),
  );
}

export function decorBottom() {
  const W = 352;
  const H = 52;
  let h = '';
  h += `<path d="M176 52 L176 38 Q130 34 96 40 Q50 44 0 50 L0 52Z" fill="url(#bn)" stroke="#050909" stroke-width="1.6"/>`;
  for (let i = 0; i < 6; i++) {
    const x = 150 - i * 24;
    h += `<path d="M${x} 52 L${x - 6} ${38 + i * 1.6} L${x - 12} 52Z" fill="url(#bnv)" stroke="#050909" stroke-width="1.2"/>`;
  }
  h += tube('M164 34 C130 26 96 28 60 18 C38 12 18 14 0 6', 6, { mid: '#27373a', hi: '#8fa59e' });
  const body = `<ellipse cx="176" cy="38" rx="48" ry="24" fill="url(#ember)" opacity="0.5"/><g filter="url(#fx)">
<g id="h">${h}</g><use href="#h" transform="translate(352 0) scale(-1 1)"/>
<path d="M146 52 Q146 22 176 22 Q206 22 206 52Z" fill="url(#bnv)" stroke="#050909" stroke-width="2"/>
<circle cx="176" cy="36" r="13" fill="url(#ball)" stroke="#050909" stroke-width="1.8"/>
<circle cx="176" cy="36" r="8" fill="url(#well)"/><circle cx="176" cy="36" r="5.2" fill="url(#lit)"/>
<ellipse cx="173.5" cy="33.5" rx="2" ry="1.2" fill="#fff"/></g>`;
  return svg(
    W,
    H,
    body,
    GRADS.join('') + fx('fx', { blur: 1.3, scale: 3.2, grain: 0.18, seed: 53, freq: 0.8 }),
  );
}

export function decorTubes() {
  const W = 800;
  const H = 200;
  let b = '';
  const paths = [
    'M-10 196 C120 190 200 120 330 110 C460 100 520 150 640 120 C700 106 760 60 810 40',
    'M-10 176 C100 170 180 100 300 90 C440 80 500 124 620 98 C690 84 730 40 810 20',
    'M-10 154 C90 150 160 80 280 70 C420 60 480 100 600 76 C660 64 710 24 810 4',
  ];
  paths.forEach((d, i) => {
    b += tube(d, 20 - i * 3, { mid: '#1d2b2c', hi: '#7f948d', rings: 16 });
  });
  for (const x of [200, 520])
    b += `<rect x="${x}" y="40" width="26" height="150" rx="9" fill="url(#bn)" stroke="#050909" stroke-width="2" transform="rotate(14 ${x} 100)"/>`;
  b += `<circle cx="80" cy="170" r="6" fill="${C.green}" opacity="0.8"/><circle cx="410" cy="106" r="5" fill="${C.green}" opacity="0.7"/>`;
  return svg(
    W,
    H,
    `<g filter="url(#fx)">${b}</g>`,
    GRADS.join('') + fx('fx', { blur: 1.8, scale: 4, grain: 0.18, seed: 55, freq: 0.7 }),
  );
}

export function decorTendons() {
  const W = 640;
  const H = 160;
  const r = rng(88);
  let b = '';
  for (let i = 0; i < 16; i++) {
    const y0 = 10 + r() * 140;
    const y1 = 10 + r() * 140;
    b += `<path d="M-10 ${f(y0)} C${f(160 + r() * 80)} ${f(y0 + (r() - 0.5) * 90)} ${f(360 + r() * 80)} ${f(y1 + (r() - 0.5) * 90)} 650 ${f(y1)}" fill="none" stroke="#0a1010" stroke-width="${f(3 + r() * 3)}"/>`;
    b += `<path d="M-10 ${f(y0 - 1)} C${f(160 + r() * 80)} ${f(y0 + (r() - 0.5) * 90 - 1)} ${f(360 + r() * 80)} ${f(y1 + (r() - 0.5) * 90 - 1)} 650 ${f(y1 - 1)}" fill="none" stroke="#7f948d" stroke-width="1.2" opacity="0.7"/>`;
  }
  for (const x of [120, 320, 520])
    b += `<rect x="${x}" y="30" width="14" height="100" rx="6" fill="url(#bn)" stroke="#050909" stroke-width="1.6"/>`;
  return svg(
    W,
    H,
    `<g filter="url(#fx)">${b}</g>`,
    GRADS.join('') + fx('fx', { blur: 1.4, scale: 3, grain: 0.16, seed: 57, freq: 0.8 }),
  );
}

export function decorExoskeleton() {
  const W = 640;
  const H = 240;
  let b = '';
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const x0 = 640 - 40 - i * 60;
    const y = 8 + i * 20 * (1 - t * 0.2);
    b += `<path d="M640 ${f(y)} C${f(x0 + 160)} ${f(y - 20)} ${f(x0)} ${f(y + 10)} ${f(x0 - 30)} ${f(y + 90 - i * 6)} L${f(x0 + 20)} ${f(y + 96 - i * 6)} C${f(x0 + 40)} ${f(y + 36)} ${f(x0 + 200)} ${f(y + 24)} 640 ${f(y + 26)}Z" fill="url(#bnv)" stroke="#050909" stroke-width="2.2" opacity="${f(1 - t * 0.25)}"/>`;
    b += `<circle cx="${f(x0 - 12)}" cy="${f(y + 88 - i * 6)}" r="4" fill="${C.green}" opacity="0.6"/>`;
  }
  return svg(
    W,
    H,
    `<g filter="url(#fx)">${b}</g>`,
    GRADS.join('') + fx('fx', { blur: 1.8, scale: 4, grain: 0.18, seed: 59, freq: 0.7 }),
  );
}

export function overlayBloom() {
  return svg(
    2000,
    400,
    `<ellipse cx="1000" cy="400" rx="1000" ry="400" fill="url(#bl)"/><ellipse cx="1000" cy="400" rx="380" ry="150" fill="url(#bl2)"/>`,
    rad('bl', [
      [0, '#c9f8e0', 0.85],
      [0.4, '#4fbf8f', 0.4],
      [1, '#4fbf8f', 0],
    ]) +
      rad('bl2', [
        [0, '#ffffff', 0.9],
        [1, '#c9f8e0', 0],
      ]),
  );
}

export function overlayStreak() {
  return svg(
    2000,
    200,
    `<ellipse cx="1000" cy="100" rx="1000" ry="46" fill="url(#st)"/><ellipse cx="1000" cy="100" rx="760" ry="7" fill="url(#st2)"/>`,
    rad('st', [
      [0, '#bff5dc', 0.7],
      [1, '#4fbf8f', 0],
    ]) +
      rad('st2', [
        [0, '#fff', 0.95],
        [1, '#fff', 0],
      ]),
  );
}

export function overlayMembrane() {
  const b = `<circle cx="256" cy="256" r="236" fill="none" stroke="${C.green}" stroke-width="22" opacity="0.35" filter="url(#b)"/>
<ellipse cx="170" cy="130" rx="150" ry="52" fill="url(#sh)" transform="rotate(-28 170 130)"/>
<ellipse cx="360" cy="400" rx="90" ry="24" fill="#fff" opacity="0.18" transform="rotate(-28 360 400)" filter="url(#b2)"/>
<path d="M40 300 Q120 360 250 440" fill="none" stroke="#dffbee" stroke-width="3" opacity="0.4" filter="url(#b2)"/>`;
  return svg(
    512,
    512,
    b,
    blurF('b', 18) +
      blurF('b2', 4) +
      rad('sh', [
        [0, '#fff', 0.55],
        [1, '#fff', 0],
      ]),
  );
}

export const SCENES = {
  'bg-app': bgApp,
  'bg-visualizer': bgVisualizer,
  'bg-titlebar': bgTitlebar,
  'bg-artwork-placeholder': bgArtworkPlaceholder,
  'mat-organic-bone': matBone,
  'mat-ribbed-machinery': matRibbed,
  'mat-dark-membrane': matMembrane,
  'decor-skeletal-top': decorTop,
  'decor-skeletal-bottom': decorBottom,
  'decor-organic-tubes': decorTubes,
  'decor-mechanical-tendons': decorTendons,
  'decor-exoskeleton': decorExoskeleton,
  'overlay-luminous-bloom': overlayBloom,
  'overlay-luminous-streak': overlayStreak,
  'overlay-artwork-membrane': overlayMembrane,
};
