import { P, chamfer, f, grainF, lin, litEdges, svg } from './lib.mjs';

// Nine-slice frames, 256x256 px (2x art). Tier 2 of the three-tier rule: matte machined chassis, thin bevels,
// one language, and a different treatment per component. No feature crosses an edge-strip boundary: the
// strips are plain gradients, so `stretch` shows no seam at any size. Slice = 2 x the CSS border width.

const N = 256;

function ringClip(S, outerC) {
  const outer = chamfer(0, 0, N, N, outerC);
  const inner = `M${S} ${S}H${N - S}V${N - S}H${S}Z`;
  return `<clipPath id="ring"><path clip-rule="evenodd" d="${outer}${inner}"/></clipPath>`;
}

// A pair of stroked edge runs (lit top-left, shaded bottom-right) at a given inset from the outside.
function edge(inset, c, lightColor, shadeColor, width = 1.6, op = 1) {
  const e = litEdges(inset, inset, N - 2 * inset, N - 2 * inset, Math.max(0, c - inset));
  return (
    `<path d="${e.light}" fill="none" stroke="${lightColor}" stroke-width="${width}" opacity="${op}"/>` +
    `<path d="${e.shade}" fill="none" stroke="${shadeColor}" stroke-width="${width}" opacity="${op}"/>`
  );
}

function wrap(S, outerC, body, defs = '') {
  return svg(N, N, `<g clip-path="url(#ring)">${body}</g>`, ringClip(S, outerC) + defs);
}

// Outer chassis rim, 10 CSS px. Dark titanium slab edge with four deliberate corner fasteners.
function windowFrame() {
  const S = 20;
  const defs =
    lin(
      'rim',
      [
        [0, '#2e3838'],
        [0.35, '#1a2121'],
        [1, '#0a0d0d'],
      ],
      0,
      0,
      1,
      1,
    ) + grainF('grain', 61, 0.05);
  let b = `<g filter="url(#grain)"><rect width="${N}" height="${N}" fill="url(#rim)"/></g>`;
  b += edge(0.8, 12, '#000', '#000', 1.8);
  b += edge(2.6, 12, P.edge, '#050707', 1.6, 0.95);
  b += edge(S - 7, 8, '#050707', '#050707', 2.4);
  b += edge(S - 4.2, 6, '#000', P.titanium, 1.6, 0.9);
  // Four fasteners: recessed, with a single slot. Not repeated anywhere else in the skin.
  for (const [cx, cy] of [
    [10, 10],
    [N - 10, 10],
    [10, N - 10],
    [N - 10, N - 10],
  ]) {
    b += `<circle cx="${cx}" cy="${cy}" r="4.4" fill="#06090a" stroke="${P.edge}" stroke-width="1.1"/>`;
    b += `<circle cx="${cx}" cy="${cy}" r="2.6" fill="#161b1b"/>`;
    b += `<path d="M${cx - 2} ${cy + 0.6}L${cx + 2} ${cy - 0.6}" stroke="#050707" stroke-width="1.2"/>`;
  }
  return wrap(S, 12, b, defs);
}

// Instrument bezel around the spectrum glass, 6 CSS px. A thin emerald edge light on the inner bottom edge only.
function visualizerFrame() {
  const S = 12;
  const defs =
    lin('rim', [
      [0, '#222a2a'],
      [1, '#0c0f0f'],
    ]) +
    lin(
      'lamp',
      [
        [0, P.emDeep],
        [0.5, P.em],
        [1, P.emDeep],
      ],
      0,
      0,
      1,
      0,
    ) +
    grainF('grain', 63, 0.05);
  let b = `<g filter="url(#grain)"><rect width="${N}" height="${N}" fill="url(#rim)"/></g>`;
  b += edge(0.8, 8, '#000', '#000', 1.6);
  b += edge(2.2, 8, P.edge, '#050707', 1.4, 0.9);
  b += edge(S - 3, 4, '#000', '#1d2525', 1.4);
  b += `<rect x="${S + 8}" y="${N - S + 1.4}" width="${N - 2 * S - 16}" height="1.8" fill="url(#lamp)" opacity="0.9"/>`;
  return wrap(S, 8, b, defs);
}

// Track-info readout bezel, 5 CSS px. Quieter than the spectrum bezel: titanium lip only.
function readoutFrame() {
  const S = 10;
  const defs =
    lin('rim', [
      [0, '#1f2727'],
      [1, '#0b0e0e'],
    ]) + grainF('grain', 65, 0.045);
  let b = `<g filter="url(#grain)"><rect width="${N}" height="${N}" fill="url(#rim)"/></g>`;
  b += edge(0.8, 7, '#000', '#000', 1.6);
  b += edge(2.2, 7, P.edge, '#050707', 1.4, 0.8);
  b += edge(S - 2.6, 3, '#000', '#1a2121', 1.4);
  return wrap(S, 7, b, defs);
}

// Equalizer bay, 4 CSS px. Almost invisible so the faders are the focus.
function equalizerFrame() {
  const S = 8;
  const defs = lin('rim', [
    [0, '#181e1e'],
    [1, '#0a0d0d'],
  ]);
  let b = `<rect width="${N}" height="${N}" fill="url(#rim)"/>`;
  b += edge(0.7, 5, '#000', '#000', 1.4);
  b += edge(1.9, 5, '#2c3535', '#050707', 1.2, 0.8);
  b += edge(S - 2.2, 2, '#000', '#171d1d', 1.2);
  return wrap(S, 5, b, defs);
}

// Playlist bezel, 4 CSS px. Flat dark, no ornament.
function playlistFrame() {
  const S = 8;
  const defs = lin('rim', [
    [0, '#141919'],
    [1, '#090b0b'],
  ]);
  let b = `<rect width="${N}" height="${N}" fill="url(#rim)"/>`;
  b += edge(0.7, 4, '#000', '#000', 1.4);
  b += edge(1.9, 4, '#2a3232', '#040606', 1.2, 0.7);
  return wrap(S, 4, b, defs);
}

// Console shelf, 8 CSS px. A raised machined shelf with a recessed collar around the controls.
function transportFrame() {
  const S = 16;
  const defs =
    lin(
      'rim',
      [
        [0, '#2a3333'],
        [0.4, '#181e1e'],
        [1, '#0b0e0e'],
      ],
      0,
      0,
      1,
      1,
    ) + grainF('grain', 67, 0.05);
  let b = `<g filter="url(#grain)"><rect width="${N}" height="${N}" fill="url(#rim)"/></g>`;
  b += edge(0.8, 10, '#000', '#000', 1.6);
  b += edge(2.4, 10, P.edge, '#050707', 1.6, 0.95);
  b += edge(S - 6, 4, '#000', P.titanium, 2, 0.9);
  b += edge(S - 3, 3, '#000', '#1d2525', 1.2);
  return wrap(S, 10, b, defs);
}

// Artwork mat, 6 CSS px. Flush, dark and quiet so the album art is the focus.
function artworkFrame() {
  const S = 12;
  const defs = lin('rim', [
    [0, '#1b2222'],
    [1, '#080a0a'],
  ]);
  let b = `<rect width="${N}" height="${N}" fill="url(#rim)"/>`;
  b += edge(0.8, 8, '#000', '#000', 1.6);
  b += edge(2.2, 8, P.edge, '#050707', 1.4, 0.8);
  b += `<path d="M${S - 4} ${S - 4}H${N - S + 4}V${N - S + 4}H${S - 4}Z" fill="none" stroke="#020404" stroke-width="4"/>`;
  return wrap(S, 8, b, defs);
}

export function renderFrames() {
  void f;
  return {
    'frame-window': windowFrame(),
    'frame-visualizer': visualizerFrame(),
    'frame-readout': readoutFrame(),
    'frame-equalizer': equalizerFrame(),
    'frame-playlist': playlistFrame(),
    'frame-transport': transportFrame(),
    'frame-artwork': artworkFrame(),
  };
}
