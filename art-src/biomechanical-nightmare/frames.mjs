import { P, chamfer, f, grainF, lin, litEdges, svg } from './lib.mjs';
// Nine-slice frames, 256x256 px (2x art). Tier 2 of the three-tier rule: matte machined chassis. Each role has
// its own silhouette and depth (review fix pass): window chassis with two large cut corners, a deep lit cavity
// for the spectrum, a flush cut-corner plate for the transport, a notched readout, thin hairlines for the lists.
// No feature crosses an edge-strip boundary: the strips are plain gradients, so `stretch` shows no seam at any
// size. Slice = 2 x the CSS border width.
const N = 256;
// Chamfer sets are [top-left, top-right, bottom-right, bottom-left].
const WIN_C = [18, 5, 18, 5];
const VIS_C = [12, 3, 12, 3];
const TR_C = [16, 4, 16, 4];
const RD_C = [10, 3, 3, 10];
const EQ_C = [8, 2, 8, 2];
function ringClip(S, outerC) {
  const outer = chamfer(0, 0, N, N, outerC);
  const inner = `M${S} ${S}H${N - S}V${N - S}H${S}Z`;
  return `<clipPath id="ring"><path clip-rule="evenodd" d="${outer}${inner}"/></clipPath>`;
}
// A pair of stroked edge runs (lit top-left, shaded bottom-right) at a given inset from the outside.
function edge(inset, c, lightColor, shadeColor, width = 1.6, op = 1) {
  const cc = Array.isArray(c) ? c.map((v) => Math.max(0, v - inset)) : Math.max(0, c - inset);
  const e = litEdges(inset, inset, N - 2 * inset, N - 2 * inset, cc);
  return (
    `<path d="${e.light}" fill="none" stroke="${lightColor}" stroke-width="${width}" opacity="${op}"/>` +
    `<path d="${e.shade}" fill="none" stroke="${shadeColor}" stroke-width="${width}" opacity="${op}"/>`
  );
}
function wrap(S, outerC, body, defs = '') {
  return svg(N, N, `<g clip-path="url(#ring)">${body}</g>`, ringClip(S, outerC) + defs);
}
// Outer chassis rim, 10 CSS px. Dark titanium slab edge, two large cut corners, two fasteners on the uncut corners.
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
  b += edge(0.8, WIN_C, '#000', '#000', 1.8);
  b += edge(2.6, WIN_C, P.edge, '#050707', 1.6, 0.95);
  b += edge(S - 7, [6, 3, 6, 3], '#050707', '#050707', 2.4);
  b += edge(S - 4.2, [4, 2, 4, 2], '#000', P.titanium, 1.6, 0.9);
  for (const [cx, cy] of [
    [N - 10, 10],
    [10, N - 10],
  ]) {
    b += `<circle cx="${cx}" cy="${cy}" r="4.4" fill="#06090a" stroke="${P.edge}" stroke-width="1.1"/>`;
    b += `<circle cx="${cx}" cy="${cy}" r="2.6" fill="#161b1b"/>`;
    b += `<path d="M${cx - 2} ${cy + 0.6}L${cx + 2} ${cy - 0.6}" stroke="#050707" stroke-width="1.2"/>`;
  }
  return wrap(S, WIN_C, b, defs);
}
// Instrument cavity around the spectrum glass, 6 CSS px. Two dark steps down to the glass, then a lit emerald
// lip on all four inner edges, brightest along the bottom.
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
  b += edge(0.8, VIS_C, '#000', '#000', 1.6);
  b += edge(2.2, VIS_C, P.edge, '#050707', 1.4, 0.9);
  b += `<path d="M${S - 3} ${S - 3}H${N - S + 3}V${N - S + 3}H${S - 3}Z" fill="none" stroke="#000" stroke-width="3"/>`;
  b += `<path d="M${S - 5.4} ${S - 5.4}H${N - S + 5.4}V${N - S + 5.4}H${S - 5.4}Z" fill="none" stroke="#070a0a" stroke-width="1.6"/>`;
  b += `<path d="M${S - 1.2} ${S - 1.2}H${N - S + 1.2}V${N - S + 1.2}H${S - 1.2}Z" fill="none" stroke="${P.emDeep}" stroke-width="1.6" opacity="0.85"/>`;
  b += `<rect x="${S + 8}" y="${N - S + 0.6}" width="${N - 2 * S - 16}" height="2.2" fill="url(#lamp)"/>`;
  return wrap(S, VIS_C, b, defs);
}
// Track-info readout bezel, 5 CSS px. Notched at the top left and bottom right, titanium lip only.
function readoutFrame() {
  const S = 10;
  const defs =
    lin('rim', [
      [0, '#1f2727'],
      [1, '#0b0e0e'],
    ]) + grainF('grain', 65, 0.045);
  let b = `<g filter="url(#grain)"><rect width="${N}" height="${N}" fill="url(#rim)"/></g>`;
  b += edge(0.8, RD_C, '#000', '#000', 1.6);
  b += edge(2.2, RD_C, P.edge, '#050707', 1.4, 0.8);
  b += edge(S - 2.6, 0, '#000', '#1a2121', 1.4);
  return wrap(S, RD_C, b, defs);
}
// Equalizer bay, 4 CSS px. A thin line with small notched corners, so the faders are the focus.
function equalizerFrame() {
  const S = 8;
  const defs = lin('rim', [
    [0, '#181e1e'],
    [1, '#0a0d0d'],
  ]);
  let b = `<rect width="${N}" height="${N}" fill="url(#rim)"/>`;
  b += edge(0.7, EQ_C, '#000', '#000', 1.4);
  b += edge(1.9, EQ_C, '#3a4545', '#1b2222', 1.2, 0.9);
  return wrap(S, EQ_C, b, defs);
}
// Playlist, 4 CSS px. A hairline only, no bevel, no ornament.
function playlistFrame() {
  const S = 8;
  const defs = lin('rim', [
    [0, '#141919'],
    [1, '#090b0b'],
  ]);
  let b = `<rect width="${N}" height="${N}" fill="url(#rim)"/>`;
  b += edge(0.7, 2, '#000', '#000', 1.4);
  b += edge(1.9, 2, '#2f3939', '#2f3939', 1.1, 0.8);
  return wrap(S, 2, b, defs);
}
// Console plate, 8 CSS px. Flush with the chassis, cut at the top left and bottom right, one lip.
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
  b += edge(0.8, TR_C, '#000', '#000', 1.6);
  b += edge(2.4, TR_C, P.edge, '#050707', 1.6, 0.95);
  b += edge(S - 3, 0, '#000', '#1d2525', 1.4);
  return wrap(S, TR_C, b, defs);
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
