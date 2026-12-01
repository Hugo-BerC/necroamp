import { C, GRADS, f, fx, lin, svg } from './lib.mjs';

// Nine-slice frames, 256x256 px (2x art). Corners are unique, the four edge strips hold whole repeating units
// so `border-image-repeat: round` never cuts a feature. Each side is the same horizontal band, rotated.

function band(S, n, kind, o) {
  const mid = 256 - 2 * S;
  const u = mid / n;
  const cy = S * (kind === 'rib' ? 0.78 : 0.5);
  let b = `<rect x="0" y="0" width="256" height="${S}" fill="url(#gm)"/>`;
  b += `<rect x="0" y="0" width="256" height="2" fill="#7f918b" opacity="0.5"/>`;
  const xs = [];
  for (let k = -1; k <= n; k++) xs.push([k, S + u * (k + 0.5)]);

  if (kind === 'vertebra') {
    const th = S * 0.46;
    b += `<rect x="0" y="${f(cy - th / 2)}" width="256" height="${f(th)}" fill="url(#tb)"/>`;
    for (const [, x] of xs) {
      // tendons crossing to the next vertebra
      const nx = x + u;
      b += `<path d="M${f(x)} ${f(cy - th * 0.28)} Q${f(x + u / 2)} ${f(cy - th * 0.62)} ${f(nx)} ${f(cy - th * 0.28)}" fill="none" stroke="#0a1010" stroke-width="2.6"/>`;
      b += `<path d="M${f(x)} ${f(cy - th * 0.28)} Q${f(x + u / 2)} ${f(cy - th * 0.62)} ${f(nx)} ${f(cy - th * 0.28)}" fill="none" stroke="#9fb0aa" stroke-width="1.1" opacity="0.8"/>`;
      b += `<path d="M${f(x)} ${f(cy + th * 0.3)} Q${f(x + u / 2)} ${f(cy + th * 0.66)} ${f(nx)} ${f(cy + th * 0.3)}" fill="none" stroke="#0a1010" stroke-width="2.2"/>`;
      b += `<path d="M${f(x)} ${f(cy + th * 0.3)} Q${f(x + u / 2)} ${f(cy + th * 0.66)} ${f(nx)} ${f(cy + th * 0.3)}" fill="none" stroke="#6c7e79" stroke-width="0.9" opacity="0.8"/>`;
    }
    for (const [k, x] of xs) {
      const w = u * 0.42;
      b += `<rect x="${f(x - w / 2)}" y="${f(S * 0.09)}" width="${f(w)}" height="${f(S * 0.82)}" rx="${f(w * 0.36)}" fill="url(#bn)" stroke="#0a1010" stroke-width="1.4"/>`;
      b += `<path d="M${f(x - w * 0.22)} ${f(S * 0.13)} L${f(x)} 2 L${f(x + w * 0.22)} ${f(S * 0.13)}Z" fill="#c4d0cb" stroke="#0a1010" stroke-width="1"/>`;
      b += `<ellipse cx="${f(x)}" cy="${f(S * 0.5)}" rx="${f(w * 0.16)}" ry="${f(S * 0.2)}" fill="#050909"/>`;
      b += `<ellipse cx="${f(x - w * 0.18)}" cy="${f(S * 0.26)}" rx="${f(w * 0.1)}" ry="${f(S * 0.07)}" fill="#fff" opacity="0.55"/>`;
      if (o.led && k % 2 === 0)
        b += `<circle cx="${f(x)}" cy="${f(S * 0.5)}" r="2.1" fill="${C.green}" opacity="0.85"/>`;
    }
  } else if (kind === 'rib') {
    // slanted ribs over a spine rod, equalizer cage
    b += `<rect x="0" y="${f(S * 0.66)}" width="256" height="${f(S * 0.24)}" fill="url(#tb)"/>`;
    for (const [k, x] of xs) {
      for (const dx of [-u * 0.22, u * 0.22]) {
        const xc = x + dx;
        b += `<path d="M${f(xc - 5)} 0 L${f(xc + 5)} 0 L${f(xc + 9)} ${f(S * 0.74)} Q${f(xc + 2)} ${f(S * 0.88)} ${f(xc - 4)} ${f(S * 0.74)}Z" fill="url(#bn)" stroke="#0a1010" stroke-width="1.3"/>`;
        b += `<path d="M${f(xc - 2)} 3 L${f(xc + 1)} 3 L${f(xc + 4)} ${f(S * 0.6)}" fill="none" stroke="#fff" stroke-width="1" opacity="0.5"/>`;
      }
      b += `<path d="M${f(x - u * 0.5)} ${f(S * 0.78)} Q${f(x)} ${f(S * 0.62)} ${f(x + u * 0.5)} ${f(S * 0.78)}" fill="none" stroke="#0a1010" stroke-width="2"/>`;
      if (o.led && k % 2 === 0)
        b += `<circle cx="${f(x)}" cy="${f(S * 0.78)}" r="1.9" fill="${C.green}" opacity="0.8"/>`;
    }
  } else if (kind === 'hose') {
    const th = S * 0.7;
    b += `<rect x="0" y="${f(cy - th / 2)}" width="256" height="${f(th)}" fill="url(#tbd)"/>`;
    const step = u / 5;
    for (let x = S - u; x < 256; x += step) {
      b += `<rect x="${f(x)}" y="${f(cy - th / 2)}" width="${f(step * 0.34)}" height="${f(th)}" fill="#030606" opacity="0.85"/>`;
      b += `<rect x="${f(x + step * 0.4)}" y="${f(cy - th / 2)}" width="${f(step * 0.12)}" height="${f(th)}" fill="#a6b6b0" opacity="0.4"/>`;
    }
    for (const [k, x] of xs) {
      b += `<rect x="${f(x - 2.5)}" y="${f(cy - th / 2 - 1.5)}" width="5" height="${f(th + 3)}" rx="2" fill="url(#bn)" stroke="#0a1010" stroke-width="1"/>`;
      if (o.led && k % 2 === 0)
        b += `<circle cx="${f(x)}" cy="${f(cy)}" r="1.5" fill="${C.green}" opacity="0.8"/>`;
    }
  } else if (kind === 'socket') {
    b += `<rect x="0" y="0" width="256" height="${f(S)}" fill="url(#bnv)" opacity="0.8"/>`;
    b += `<rect x="0" y="${f(S * 0.18)}" width="256" height="${f(S * 0.34)}" fill="#111a1a" opacity="0.55"/>`;
    for (const [k, x] of xs) {
      b += `<path d="M${f(x - u * 0.32)} ${f(S)} L${f(x)} ${f(S * 0.46)} L${f(x + u * 0.32)} ${f(S)}Z" fill="url(#bn)" stroke="#0a1010" stroke-width="1.3"/>`;
      b += `<ellipse cx="${f(x)}" cy="${f(S * 0.3)}" rx="${f(u * 0.2)}" ry="${f(S * 0.1)}" fill="#030606"/>`;
      b += `<ellipse cx="${f(x - u * 0.06)}" cy="${f(S * 0.27)}" rx="${f(u * 0.06)}" ry="${f(S * 0.03)}" fill="#fff" opacity="0.5"/>`;
      if (o.led && k % 2 === 0)
        b += `<circle cx="${f(x)}" cy="${f(S * 0.3)}" r="1.6" fill="${C.green}" opacity="0.7"/>`;
    }
  }
  // inner lip: dark depth plus a thin dim sea-green seam
  b += `<rect x="0" y="${f(S - 7)}" width="256" height="7" fill="url(#sh)"/>`;
  b += `<rect x="0" y="${f(S - 1.8)}" width="256" height="1.8" fill="${C.deep}" opacity="0.9"/>`;
  return b;
}

function corner(S, style) {
  const c = S * 0.5;
  let o = `<path d="M0 0 H${S} V${f(S * 0.42)} Q${f(S * 0.58)} ${f(S * 0.58)} ${f(S * 0.42)} ${S} H0Z" fill="url(#gm)"/>`;
  o += `<path d="M2 2 H${S} V${f(S * 0.3)} Q${f(S * 0.5)} ${f(S * 0.5)} ${f(S * 0.3)} ${S} H2Z" fill="none" stroke="#0a1010" stroke-width="2"/>`;
  // arch spurs growing out of the knuckle along both edges
  o += `<path d="M${c} ${c} Q${f(S * 0.78)} ${f(S * 0.36)} ${S} ${f(S * 0.14)} L${S} ${f(S * 0.46)} Q${f(S * 0.74)} ${f(S * 0.6)} ${c} ${f(c + S * 0.1)}Z" fill="url(#bnv)" stroke="#0a1010" stroke-width="1.5"/>`;
  o += `<path d="M${c} ${c} Q${f(S * 0.36)} ${f(S * 0.78)} ${f(S * 0.14)} ${S} L${f(S * 0.46)} ${S} Q${f(S * 0.6)} ${f(S * 0.74)} ${f(c + S * 0.1)} ${c}Z" fill="url(#bn)" stroke="#0a1010" stroke-width="1.5"/>`;
  o += `<circle cx="${c}" cy="${c}" r="${f(S * 0.43)}" fill="url(#ball)" stroke="#050909" stroke-width="2"/>`;
  o += `<circle cx="${c}" cy="${c}" r="${f(S * 0.32)}" fill="none" stroke="#0d1414" stroke-width="1.6" opacity="0.8"/>`;
  o += `<circle cx="${c}" cy="${c}" r="${f(S * 0.2)}" fill="url(#well)" stroke="#0a1010" stroke-width="1.4"/>`;
  if (style === 'eye') {
    o += `<circle cx="${c}" cy="${c}" r="${f(S * 0.12)}" fill="url(#lit)" opacity="0.8"/>`;
    o += `<ellipse cx="${f(c - S * 0.04)}" cy="${f(c - S * 0.05)}" rx="${f(S * 0.035)}" ry="${f(S * 0.025)}" fill="#fff" opacity="0.8"/>`;
  } else {
    o += `<circle cx="${c}" cy="${c}" r="${f(S * 0.07)}" fill="${C.green}" opacity="0.55"/>`;
    o += `<ellipse cx="${f(c - S * 0.14)}" cy="${f(c - S * 0.18)}" rx="${f(S * 0.1)}" ry="${f(S * 0.06)}" fill="#fff" opacity="0.55" transform="rotate(-35 ${f(c - S * 0.14)} ${f(c - S * 0.18)})"/>`;
  }
  return o;
}

export function frameSvg({ S, n, kind, cornerStyle = 'knuckle', led = true, seed = 3 }) {
  const trap = `M0 0 H256 L${256 - S} ${S} H${S}Z`;
  const bandMarkup = band(S, n, kind, { led });
  const sides = [0, 90, 180, 270]
    .map(
      (r, i) =>
        `<clipPath id="c${i}"><path d="${trap}" transform="rotate(${r} 128 128)"/></clipPath><g clip-path="url(#c${i})"><g transform="rotate(${r} 128 128)">${bandMarkup}</g></g>`,
    )
    .join('');
  const cm = corner(S, cornerStyle);
  const corners = `<g>${cm}</g><g transform="translate(256 0) scale(-1 1)">${cm}</g><g transform="translate(0 256) scale(1 -1)">${cm}</g><g transform="translate(256 256) scale(-1 -1)">${cm}</g>`;
  return svg(
    256,
    256,
    `<g filter="url(#fx)">${sides}${corners}</g>`,
    GRADS.join('') + fx('fx', { blur: 1.4, scale: 3.4, grain: 0.2, seed, freq: 0.7 }),
  );
}

export const FRAMES = {
  'frame-window': { S: 48, n: 4, kind: 'vertebra', cornerStyle: 'knuckle', seed: 3 },
  'frame-playlist': { S: 40, n: 4, kind: 'vertebra', cornerStyle: 'knuckle', led: false, seed: 5 },
  'frame-equalizer': { S: 40, n: 8, kind: 'rib', cornerStyle: 'knuckle', seed: 7 },
  'frame-visualizer': { S: 40, n: 4, kind: 'hose', cornerStyle: 'eye', seed: 9 },
  'frame-artwork': { S: 48, n: 5, kind: 'socket', cornerStyle: 'eye', seed: 13 },
  'frame-transport': { S: 32, n: 4, kind: 'hose', cornerStyle: 'knuckle', led: false, seed: 17 },
};

export function renderFrames() {
  const out = {};
  for (const [id, p] of Object.entries(FRAMES)) out[id] = frameSvg(p);
  return out;
}
void lin;
