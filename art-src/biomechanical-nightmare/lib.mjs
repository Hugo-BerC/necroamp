// Shared helpers for the Biomechanical Nightmare artwork sources (redesign "The Resonator").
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

// Palette of docs/design/biomech-redesign-proposal.md, section 2.
export const P = {
  void: '#050707',
  steel: '#0b0e0e',
  graphite: '#161b1b',
  graphite2: '#1d2424',
  titanium: '#2a3231',
  edge: '#4a5655',
  pale: '#8a9896',
  bone: '#3a3f3c',
  em: '#19e68c',
  emMid: '#0fa866',
  emDeep: '#0a6b45',
  emPale: '#b8ffe0',
  text: '#e6efec',
};

export function svg(w, h, body, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`;
}

const stops = (list) =>
  list
    .map(
      ([o, c, a]) =>
        `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`,
    )
    .join('');

export function lin(id, list, x1 = 0, y1 = 0, x2 = 0, y2 = 1) {
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`;
}

export function rad(id, list, cx = 0.5, cy = 0.5, r = 0.5, fx, fy) {
  const focal = fx === undefined ? '' : ` fx="${fx}" fy="${fy}"`;
  return `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"${focal}>${stops(list)}</radialGradient>`;
}

export const blurF = (id, sd) =>
  `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;

// Fine fixed-seed grain clipped to the alpha of the group, so machined faces are not flat plastic.
export const grainF = (id, seed = 7, amount = 0.07) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${seed}" result="n"/>
<feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${amount * 2} 0 0 0 ${-amount * 0.45}" result="g"/>
<feComposite in="g" in2="SourceAlpha" operator="in" result="g2"/>
<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="g2"/></feMerge>
</filter>`;

// Rectangle with 45 degree cut corners. c is one number or [tl, tr, br, bl].
export function chamfer(x, y, w, h, c) {
  const [tl, tr, br, bl] = Array.isArray(c) ? c : [c, c, c, c];
  return (
    `M${f(x + tl)} ${f(y)}H${f(x + w - tr)}L${f(x + w)} ${f(y + tr)}V${f(y + h - br)}` +
    `L${f(x + w - br)} ${f(y + h)}H${f(x + bl)}L${f(x)} ${f(y + h - bl)}V${f(y + tl)}Z`
  );
}

// The lit (top, left) and shaded (bottom, right) edge runs of a chamfered rectangle.
// c is one number or [tl, tr, br, bl], like chamfer().
export function litEdges(x, y, w, h, c) {
  const [tl, tr, br, bl] = Array.isArray(c) ? c : [c, c, c, c];
  return {
    light: `M${f(x)} ${f(y + h - bl)}V${f(y + tl)}L${f(x + tl)} ${f(y)}H${f(x + w - tr)}`,
    shade: `M${f(x + w - tr)} ${f(y)}L${f(x + w)} ${f(y + tr)}V${f(y + h - br)}L${f(x + w - br)} ${f(y + h)}H${f(x + bl)}L${f(x)} ${f(y + h - bl)}`,
  };
}
