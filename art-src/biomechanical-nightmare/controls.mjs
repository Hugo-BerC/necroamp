import { P, blurF, chamfer, f, grainF, lin, litEdges, svg } from './lib.mjs';

// Machined keys, thumbs, switches, rails and fills. Tier 1 of the three-tier rule: crisp, flat-lit,
// high contrast, no organic form. All emerald light in the skin lives on these parts.
// Glyphs are NOT baked in. The SVG icons under assets/icons sit on top of the faces.

const GRAD = (id, top, bottom) =>
  lin(id, [
    [0, top],
    [1, bottom],
  ]);

/**
 * One physical key set into a collar. W and H are pixels at 2x. The box keeps a 4 px transparent margin
 * so the focus ring and the baked light never clip.
 * state: normal hover pressed disabled checked playing
 */
function key({ W, H, c, state, slit = 0.34, seed }) {
  const m = 4;
  const lit = state === 'checked' || state === 'playing';
  const hover = state === 'hover';
  const pressed = state === 'pressed';
  const dim = state === 'disabled';
  const dy = pressed ? 2 : state === 'playing' ? 1 : 0;
  const x = m;
  const y = m;
  const w = W - 2 * m;
  const h = H - 2 * m;
  const collar = Math.max(4, Math.round(W / 22));
  const topC = dim ? '#171c1c' : pressed ? '#141919' : hover ? '#2d3636' : '#262e2e';
  const botC = dim ? '#101414' : pressed ? '#0e1212' : hover ? '#1a2020' : '#151a1a';
  const planeTop = dim ? '#151a1a' : pressed ? '#101515' : hover ? '#283030' : '#20282a';
  const planeBot = dim ? '#101414' : pressed ? '#0d1111' : hover ? '#1b2222' : '#181e1e';
  const defs =
    GRAD('body', topC, botC) +
    GRAD('plane', planeTop, planeBot) +
    blurF('glow', 2.4) +
    blurF('soft', 1.6) +
    grainF('grain', seed, dim ? 0.03 : 0.065);
  let b = '';
  // Baked, localised light. Only lit or hovered keys emit it.
  if (lit || hover) {
    const col = lit ? P.em : P.emDeep;
    b += `<path d="${chamfer(x - 0.5, y - 0.5, w + 1, h + 1, c)}" fill="none" stroke="${col}" stroke-width="${lit ? 3 : 2}" opacity="${lit ? 0.55 : 0.5}" filter="url(#glow)"/>`;
  }
  // Collar: the recess the key sits in. Dark on the lit side, a thin titanium lip on the far side.
  b += `<path d="${chamfer(x, y, w, h, c)}" fill="#050707"/>`;
  const outer = litEdges(x + 0.8, y + 0.8, w - 1.6, h - 1.6, c);
  b += `<path d="${outer.shade}" fill="none" stroke="${dim ? '#1a2020' : P.titanium}" stroke-width="1.6" opacity="0.9"/>`;
  b += `<path d="${outer.light}" fill="none" stroke="#000" stroke-width="1.6" opacity="0.9"/>`;
  // Key body.
  const bx = x + collar;
  const by = y + collar + dy;
  const bw = w - 2 * collar;
  const bh = h - 2 * collar - (pressed ? 0 : 0);
  b += `<g filter="url(#grain)">`;
  b += `<path d="${chamfer(bx, by, bw, bh, Math.max(3, c - collar + 1))}" fill="url(#body)"/>`;
  b += `</g>`;
  const e = litEdges(bx + 0.8, by + 0.8, bw - 1.6, bh - 1.6, Math.max(3, c - collar + 1));
  b += `<path d="${e.light}" fill="none" stroke="${dim ? '#2a3232' : pressed ? '#2a3434' : P.edge}" stroke-width="1.8" opacity="${dim ? 0.5 : 0.95}"/>`;
  b += `<path d="${e.shade}" fill="none" stroke="#050707" stroke-width="1.8" opacity="0.95"/>`;
  // Face plane, one step in. Defines the cap without a gradient across the whole face.
  const pi = Math.round(W / 14);
  b += `<path d="${chamfer(bx + pi, by + pi, bw - 2 * pi, bh - 2 * pi, Math.max(2, c - collar - pi + 3))}" fill="url(#plane)" stroke="#0a0d0d" stroke-width="1.2"/>`;
  if (!pressed && !dim)
    b += `<path d="M${f(bx + pi + 2)} ${f(by + pi + 0.9)}H${f(bx + bw - pi - 4)}" stroke="#ffffff" stroke-width="1" opacity="${hover ? 0.2 : 0.12}"/>`;
  // LED slit under the glyph. Dim when idle, emerald when checked or playing.
  const sw = (bw - 2 * pi) * (state === 'playing' ? slit * 1.5 : slit);
  const sx = bx + (bw - sw) / 2;
  const sy = by + bh - pi - 7;
  if (lit) {
    b += `<rect x="${f(sx)}" y="${f(sy)}" width="${f(sw)}" height="3.4" rx="1.7" fill="${P.em}" opacity="0.8" filter="url(#glow)"/>`;
    b += `<rect x="${f(sx)}" y="${f(sy)}" width="${f(sw)}" height="3.4" rx="1.7" fill="${P.emPale}"/>`;
  } else {
    const col = hover ? P.emDeep : dim ? '#0b1210' : '#0d1c17';
    b += `<rect x="${f(sx)}" y="${f(sy)}" width="${f(sw)}" height="3.4" rx="1.7" fill="${col}" stroke="#050808" stroke-width="0.8"/>`;
  }
  if (pressed) {
    b += `<path d="${chamfer(bx, by, bw, bh, Math.max(3, c - collar + 1))}" fill="#000" opacity="0.22"/>`;
  }
  return svg(W, H, b, defs);
}

// Window control key, 28x22 CSS at 2x with 3 CSS px chamfer. state: normal hover pressed
function winKey(state) {
  const W = 56;
  const H = 44;
  const hover = state === 'hover';
  const pressed = state === 'pressed';
  const defs =
    GRAD(
      'body',
      pressed ? '#101515' : hover ? '#2c3535' : '#222a2a',
      pressed ? '#0d1111' : '#161b1b',
    ) + blurF('glow', 1.8);
  let b = '';
  if (hover)
    b += `<path d="${chamfer(2.5, 2.5, W - 5, H - 5, 6)}" fill="none" stroke="${P.em}" stroke-width="2" opacity="0.5" filter="url(#glow)"/>`;
  b += `<path d="${chamfer(3, 3, W - 6, H - 6, 6)}" fill="url(#body)" stroke="#050707" stroke-width="1.4"/>`;
  const e = litEdges(4, 4, W - 8, H - 8, 5);
  b += `<path d="${e.light}" fill="none" stroke="${pressed ? '#2a3434' : P.edge}" stroke-width="1.6" opacity="0.9"/>`;
  if (hover)
    b += `<path d="M10 ${H - 5}H${W - 10}" stroke="${P.em}" stroke-width="2.2" opacity="0.9"/>`;
  return svg(W, H, b, defs);
}

// Latch switch 96x48 (48x24 CSS). A recessed slot with a machined slider cap and a status LED.
function sw(on) {
  const defs =
    GRAD('cap', '#2b3434', '#171d1d') + blurF('glow', 2.2) + GRAD('slot', '#050707', '#0d1111');
  let b = '';
  if (on)
    b += `<rect x="9" y="11" width="78" height="26" rx="6" fill="none" stroke="${P.em}" stroke-width="2" opacity="0.45" filter="url(#glow)"/>`;
  b += `<path d="${chamfer(6, 8, 84, 32, 8)}" fill="url(#slot)" stroke="#000" stroke-width="1.4"/>`;
  b += `<path d="M9 38H${81 + 6}" stroke="${P.titanium}" stroke-width="1.4" opacity="0.8"/>`;
  // lit travel
  if (on)
    b += `<rect x="12" y="20" width="72" height="8" rx="2" fill="${P.emDeep}" opacity="0.8"/>`;
  else b += `<rect x="12" y="20" width="72" height="8" rx="2" fill="#0a0e0e"/>`;
  const cx = on ? 54 : 12;
  b += `<path d="${chamfer(cx, 11, 30, 26, 5)}" fill="url(#cap)" stroke="#050707" stroke-width="1.4"/>`;
  const e = litEdges(cx + 1, 12, 28, 24, 4);
  b += `<path d="${e.light}" fill="none" stroke="${P.edge}" stroke-width="1.5" opacity="0.9"/>`;
  b += `<rect x="${cx + 12}" y="16" width="6" height="16" rx="1.5" fill="${on ? P.em : '#0d1a16'}" stroke="#050808" stroke-width="0.8"/>`;
  if (on)
    b += `<rect x="${cx + 13.5}" y="16" width="3" height="16" fill="${P.emPale}" opacity="0.9"/>`;
  return svg(96, 48, b, defs);
}

// Slider caps. A machined bar cap with a crisp emerald marker line. Not an orb.
function cap({ W, H, horizontalMarker, seed }) {
  const defs = GRAD('cb', '#313a3a', '#171d1d') + blurF('glow', 1.6) + grainF('grain', seed, 0.06);
  const m = 3;
  const c = 4;
  let b = `<path d="${chamfer(m + 0.5, m + 2, W - 2 * m - 1, H - 2 * m - 1, c)}" fill="#000" opacity="0.55" filter="url(#glow)"/>`;
  b += `<g filter="url(#grain)"><path d="${chamfer(m, m, W - 2 * m, H - 2 * m, c)}" fill="url(#cb)" stroke="#040606" stroke-width="1.6"/></g>`;
  const e = litEdges(m + 1.2, m + 1.2, W - 2 * m - 2.4, H - 2 * m - 2.4, c - 1);
  b += `<path d="${e.light}" fill="none" stroke="${P.edge}" stroke-width="1.6" opacity="0.95"/>`;
  b += `<path d="${e.shade}" fill="none" stroke="#050707" stroke-width="1.6" opacity="0.9"/>`;
  if (horizontalMarker) {
    const y = H / 2;
    b += `<rect x="${f(m + 5)}" y="${f(y - 1.6)}" width="${f(W - 2 * m - 10)}" height="3.2" rx="1" fill="${P.em}" filter="url(#glow)" opacity="0.7"/>`;
    b += `<rect x="${f(m + 5)}" y="${f(y - 1.1)}" width="${f(W - 2 * m - 10)}" height="2.2" rx="0.8" fill="${P.emPale}"/>`;
  } else {
    const x = W / 2;
    b += `<rect x="${f(x - 1.6)}" y="${f(m + 5)}" width="3.2" height="${f(H - 2 * m - 10)}" rx="1" fill="${P.em}" filter="url(#glow)" opacity="0.7"/>`;
    b += `<rect x="${f(x - 1.1)}" y="${f(m + 5)}" width="2.2" height="${f(H - 2 * m - 10)}" rx="0.8" fill="${P.emPale}"/>`;
  }
  return svg(W, H, b, defs);
}

// Vertical EQ rail, 24x600 px (12x300 CSS). Nine-slice: slice 24/8. The channel centre is 8 px wide.
function railV() {
  const H = 600;
  const defs = GRAD('cap', '#242c2c', '#161b1b');
  let b = `<path d="${chamfer(0, 0, 24, H, 5)}" fill="#171c1c"/>`;
  b += `<rect x="0" y="0" width="1.6" height="${H}" fill="${P.edge}" opacity="0.6"/>`;
  b += `<rect x="22.4" y="0" width="1.6" height="${H}" fill="#050707"/>`;
  b += `<rect x="8" y="24" width="8" height="${H - 48}" fill="#020404"/>`;
  b += `<rect x="8" y="24" width="1.6" height="${H - 48}" fill="#000"/>`;
  b += `<rect x="14.4" y="24" width="1.6" height="${H - 48}" fill="#1c2525"/>`;
  // Tick marks on the walls: 0 dB centre line is longer. Spaced by dB, not decoration.
  const top = 24;
  const span = H - 48;
  for (let i = 0; i <= 8; i++) {
    const y = top + (span * i) / 8;
    const major = i === 4 || i === 0 || i === 8;
    b += `<rect x="${major ? 0 : 2}" y="${f(y - 0.8)}" width="${major ? 7 : 5}" height="1.6" fill="${major ? P.pale : P.edge}" opacity="${major ? 0.9 : 0.7}"/>`;
    b += `<rect x="${major ? 17 : 17}" y="${f(y - 0.8)}" width="${major ? 7 : 5}" height="1.6" fill="${major ? P.pale : P.edge}" opacity="${major ? 0.9 : 0.7}"/>`;
  }
  // End caps
  for (const y of [0, H - 24]) {
    b += `<path d="${chamfer(0, y, 24, 24, 5)}" fill="url(#cap)" stroke="#050707" stroke-width="1.4"/>`;
    b += `<rect x="8" y="${y + 10}" width="8" height="4" rx="1" fill="#020404"/>`;
  }
  return svg(24, H, b, defs);
}

// Horizontal rail, 800x20 px (400x10 CSS). Nine-slice: slice 6 / 20. Centre channel is 8 px (4 CSS).
function railH() {
  const W = 800;
  const H = 20;
  let b = `<path d="${chamfer(0, 0, W, H, 5)}" fill="#171c1c"/>`;
  b += `<rect x="0" y="0" width="${W}" height="1.4" fill="${P.edge}" opacity="0.6"/>`;
  b += `<rect x="0" y="${H - 1.4}" width="${W}" height="1.4" fill="#050707"/>`;
  b += `<rect x="20" y="6" width="${W - 40}" height="8" fill="#020404"/>`;
  b += `<rect x="20" y="6" width="${W - 40}" height="1.4" fill="#000"/>`;
  b += `<rect x="20" y="12.6" width="${W - 40}" height="1.4" fill="#1c2525"/>`;
  // End stops
  for (const x of [0, W - 20]) {
    b += `<path d="${chamfer(x, 0, 20, H, 4)}" fill="#1f2727" stroke="#050707" stroke-width="1.2"/>`;
    b += `<rect x="${x + 8}" y="6" width="4" height="8" rx="1" fill="#020404"/>`;
  }
  return svg(W, H, b);
}

function fillV() {
  const H = 600;
  const defs = lin(
    'fv',
    [
      [0, P.emPale],
      [0.35, P.em],
      [1, P.emMid],
    ],
    0,
    0,
    1,
    0,
  );
  let b = `<rect x="0" y="0" width="8" height="${H}" fill="url(#fv)"/>`;
  b += `<rect x="2.6" y="0" width="1.6" height="${H}" fill="${P.emPale}" opacity="0.6"/>`;
  return svg(8, H, b, defs);
}
function fillH() {
  const W = 2400;
  const defs = lin('fh', [
    [0, P.emPale],
    [0.4, P.em],
    [1, P.emMid],
  ]);
  let b = `<rect x="0" y="0" width="${W}" height="8" fill="url(#fh)"/>`;
  b += `<rect x="0" y="2.4" width="${W}" height="1.6" fill="${P.emPale}" opacity="0.6"/>`;
  return svg(W, 8, b, defs);
}

export function renderControls() {
  const o = {};
  for (const s of ['normal', 'hover', 'pressed', 'disabled'])
    o[`transport-${s}`] = key({ W: 88, H: 88, c: 10, state: s, seed: 21 });
  for (const s of ['normal', 'hover', 'pressed', 'checked', 'disabled'])
    o[`toggle-${s}`] = key({ W: 80, H: 80, c: 9, state: s, seed: 23 });
  for (const s of ['normal', 'hover', 'pressed', 'playing', 'disabled'])
    o[`key-play-${s}`] = key({ W: 128, H: 128, c: 14, state: s, slit: 0.3, seed: 25 });
  for (const s of ['normal', 'hover', 'pressed']) o[`win-${s}`] = winKey(s);
  o['switch-off'] = sw(false);
  o['switch-on'] = sw(true);
  o['thumb-eq-fader'] = cap({ W: 48, H: 28, horizontalMarker: true, seed: 41 });
  o['thumb-preamp'] = cap({ W: 60, H: 28, horizontalMarker: true, seed: 42 });
  o['thumb-volume'] = cap({ W: 28, H: 48, horizontalMarker: false, seed: 43 });
  o['thumb-seek'] = cap({ W: 28, H: 48, horizontalMarker: false, seed: 44 });
  o['track-eq-vertical'] = railV();
  o['track-seek'] = railH();
  o['track-volume'] = railH();
  o['fill-eq-vertical'] = fillV();
  o['fill-seek'] = fillH();
  o['fill-volume'] = fillH();
  return o;
}
