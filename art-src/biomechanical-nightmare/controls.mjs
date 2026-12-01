import { C, GRADS, blurF, f, fx, lin, rad, svg } from './lib.mjs';

const FX = (seed) => fx('fx', { blur: 1.3, scale: 3, grain: 0.16, seed, freq: 0.9 });

// Round socket (transport button), 64x64. state: normal hover pressed disabled
function socket(state) {
  const lit = state === 'hover';
  const dim = state === 'disabled';
  const dy = state === 'pressed' ? 1.5 : 0;
  let b = '';
  if (lit) b += `<circle cx="32" cy="32" r="31" fill="url(#ember)"/>`;
  b += `<g filter="url(#fx)" opacity="${dim ? 0.45 : 1}">`;
  b += `<circle cx="32" cy="32" r="28.5" fill="url(#ball)" stroke="#050909" stroke-width="2"/>`;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    b += `<path d="M${f(32 + Math.cos(a - 0.12) * 27)} ${f(32 + Math.sin(a - 0.12) * 27)} L${f(32 + Math.cos(a) * 30.5)} ${f(32 + Math.sin(a) * 30.5)} L${f(32 + Math.cos(a + 0.12) * 27)} ${f(32 + Math.sin(a + 0.12) * 27)}Z" fill="#aab9b3" stroke="#0a1010" stroke-width="0.8"/>`;
  }
  b += `<circle cx="32" cy="${32 + dy}" r="21" fill="#050909"/>`;
  b += `<circle cx="32" cy="${32 + dy}" r="19" fill="url(#well)"/>`;
  b += `<circle cx="32" cy="${32 + dy}" r="19" fill="none" stroke="${lit ? C.glow : state === 'pressed' ? '#0b2a22' : '#1c4a3e'}" stroke-width="${lit ? 2 : 1.4}"/>`;
  if (state === 'pressed') b += `<circle cx="32" cy="32" r="28" fill="#000" opacity="0.28"/>`;
  b += `<ellipse cx="22" cy="17" rx="8" ry="3" fill="#fff" opacity="${state === 'pressed' ? 0.2 : 0.6}" transform="rotate(-32 22 17)"/>`;
  b += `</g>`;
  return svg(64, 64, b, GRADS.join('') + FX(21));
}

// Square toggle plate, 64x64. state: normal hover pressed checked disabled
function toggle(state) {
  const on = state === 'checked';
  const dim = state === 'disabled';
  let b = '';
  if (on || state === 'hover')
    b += `<rect x="2" y="2" width="60" height="60" rx="20" fill="url(#ember)" opacity="${on ? 1 : 0.6}"/>`;
  b += `<g filter="url(#fx)" opacity="${dim ? 0.45 : 1}">`;
  b += `<rect x="5" y="5" width="54" height="54" rx="15" fill="url(#bnv)" stroke="#050909" stroke-width="2"/>`;
  b += `<path d="M9 16 Q9 9 16 9 H48" fill="none" stroke="#fff" stroke-width="1.6" opacity="0.5"/>`;
  b += `<rect x="13" y="13" width="38" height="38" rx="10" fill="#060c0c" stroke="${on ? C.glow : '#1c4a3e'}" stroke-width="${on ? 2.4 : 1.5}"/>`;
  b += `<rect x="15" y="15" width="34" height="34" rx="9" fill="${on ? '#0f3a2e' : state === 'pressed' ? '#030606' : '#0a1414'}"/>`;
  if (on)
    b += `<rect x="15" y="15" width="34" height="34" rx="9" fill="url(#ember)" opacity="0.7"/>`;
  b += `<circle cx="9" cy="9" r="2" fill="#0a1010"/><circle cx="55" cy="55" r="2" fill="#0a1010"/><circle cx="55" cy="9" r="2" fill="#0a1010"/><circle cx="9" cy="55" r="2" fill="#0a1010"/>`;
  if (state === 'pressed')
    b += `<rect x="5" y="5" width="54" height="54" rx="15" fill="#000" opacity="0.3"/>`;
  b += `</g>`;
  return svg(64, 64, b, GRADS.join('') + FX(23));
}

// Eye in an orifice socket for play and pause, 112x112. state: normal hover pressed playing disabled
function eye(state) {
  const open = state === 'playing' || state === 'hover';
  const dim = state === 'disabled';
  const pressed = state === 'pressed';
  const dy = pressed ? 2.5 : 0;
  let b = '';
  if (open)
    b += `<circle cx="56" cy="56" r="55" fill="url(#ember)" opacity="${state === 'playing' ? 1 : 0.75}"/>`;
  b += `<g filter="url(#fx)" opacity="${dim ? 0.45 : 1}">`;
  // outer fleshy bone ring with 14 spurs
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.1;
    const l = i % 2 === 0 ? 55 : 51;
    b += `<path d="M${f(56 + Math.cos(a - 0.15) * 46)} ${f(56 + Math.sin(a - 0.15) * 46)} L${f(56 + Math.cos(a) * l)} ${f(56 + Math.sin(a) * l)} L${f(56 + Math.cos(a + 0.15) * 46)} ${f(56 + Math.sin(a + 0.15) * 46)}Z" fill="#9aaba5" stroke="#070c0c" stroke-width="1.2"/>`;
  }
  b += `<circle cx="56" cy="56" r="47" fill="url(#ball)" stroke="#050909" stroke-width="2.4"/>`;
  b += `<circle cx="56" cy="56" r="40" fill="#08100f" stroke="#2a3a37" stroke-width="2"/>`;
  b += `<circle cx="56" cy="${56 + dy}" r="36" fill="url(#well)"/>`;
  // iris
  const iris = open ? 'url(#lit)' : dim ? '#0b1514' : pressed ? '#0a2a22' : '#124337';
  b += `<circle cx="56" cy="${56 + dy}" r="28" fill="${iris}"/>`;
  b += `<circle cx="56" cy="${56 + dy}" r="28" fill="none" stroke="${open ? C.pale : '#2c7a63'}" stroke-width="1.6" opacity="${open ? 0.9 : 0.6}"/>`;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    b += `<path d="M${f(56 + Math.cos(a) * 17)} ${f(56 + dy + Math.sin(a) * 17)} L${f(56 + Math.cos(a) * 27)} ${f(56 + dy + Math.sin(a) * 27)}" stroke="#031210" stroke-width="1" opacity="${open ? 0.35 : 0.5}"/>`;
  }
  // pupil, dark so the play and pause glyph stays readable
  b += `<circle cx="56" cy="${56 + dy}" r="17" fill="#010404"/>`;
  b += `<circle cx="56" cy="${56 + dy}" r="17" fill="none" stroke="#000" stroke-width="2"/>`;
  // upper lid: heavy when idle, retracted when open
  if (!open) {
    b += `<path d="M24 ${50 + dy} Q56 ${14 + dy} 88 ${50 + dy} Q56 ${30 + dy} 24 ${50 + dy}Z" fill="#1b2627" stroke="#050909" stroke-width="1.6"/>`;
    b += `<path d="M28 ${47 + dy} Q56 ${22 + dy} 84 ${47 + dy}" fill="none" stroke="#9fb0aa" stroke-width="1.4" opacity="0.6"/>`;
  }
  if (pressed) b += `<circle cx="56" cy="56" r="46" fill="#000" opacity="0.3"/>`;
  b += `<ellipse cx="38" cy="30" rx="14" ry="4.6" fill="#fff" opacity="${pressed ? 0.25 : 0.7}" transform="rotate(-34 38 30)"/>`;
  b += `<ellipse cx="73" cy="76" rx="6" ry="2.2" fill="#fff" opacity="0.3" transform="rotate(-34 73 76)"/>`;
  b += `</g>`;
  return svg(112, 112, b, GRADS.join('') + FX(25));
}

// Latch switch 96x48
function sw(on) {
  let b = on
    ? `<rect x="2" y="2" width="92" height="44" rx="22" fill="url(#ember)" opacity="0.8"/>`
    : '';
  b += `<g filter="url(#fx)">`;
  b += `<rect x="6" y="8" width="84" height="32" rx="16" fill="url(#bnv)" stroke="#050909" stroke-width="2"/>`;
  b += `<rect x="11" y="13" width="74" height="22" rx="11" fill="${on ? '#0e3b2f' : '#050a0a'}" stroke="${on ? C.glow : '#1c4a3e'}" stroke-width="1.6"/>`;
  const cx = on ? 70 : 26;
  b += `<circle cx="${cx}" cy="24" r="11" fill="url(#ball)" stroke="#050909" stroke-width="1.6"/>`;
  b += `<circle cx="${cx}" cy="24" r="4.6" fill="${on ? 'url(#lit)' : '#0d1717'}"/>`;
  b += `<ellipse cx="${cx - 3}" cy="19" rx="4" ry="1.6" fill="#fff" opacity="0.7"/>`;
  b += `</g>`;
  return svg(96, 48, b, GRADS.join('') + FX(27));
}

// Thumbs
function bulb(seed, collar) {
  let b = `<circle cx="24" cy="24" r="22" fill="url(#ember)" opacity="0.7"/><g filter="url(#fx)">`;
  b += `<circle cx="24" cy="24" r="16" fill="url(#ball)" stroke="#050909" stroke-width="1.8"/>`;
  if (collar)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      b += `<path d="M${f(24 + Math.cos(a - 0.2) * 15)} ${f(24 + Math.sin(a - 0.2) * 15)} L${f(24 + Math.cos(a) * 19.5)} ${f(24 + Math.sin(a) * 19.5)} L${f(24 + Math.cos(a + 0.2) * 15)} ${f(24 + Math.sin(a + 0.2) * 15)}Z" fill="#a8b8b2" stroke="#0a1010" stroke-width="0.9"/>`;
    }
  b += `<circle cx="24" cy="24" r="10" fill="url(#lit)" stroke="#06100d" stroke-width="1.4"/>`;
  b += `<ellipse cx="20" cy="19" rx="4.4" ry="2.2" fill="#fff" opacity="0.85" transform="rotate(-30 20 19)"/>`;
  b += `</g>`;
  return svg(48, 48, b, GRADS.join('') + FX(seed));
}
function vertebra() {
  let b = `<ellipse cx="34" cy="16" rx="32" ry="14" fill="url(#ember)" opacity="0.5"/><g filter="url(#fx)">`;
  b += `<path d="M5 8 Q5 3 11 3 H57 Q63 3 63 8 V24 Q63 29 57 29 H11 Q5 29 5 24Z" fill="url(#bnv)" stroke="#050909" stroke-width="1.8"/>`;
  b += `<path d="M20 3 L26 -1 L42 -1 L48 3Z" fill="#c4d0cb" stroke="#0a1010" stroke-width="1"/>`;
  b += `<rect x="16" y="10" width="36" height="12" rx="6" fill="#050a0a" stroke="#1c4a3e" stroke-width="1.2"/>`;
  b += `<rect x="20" y="13" width="28" height="6" rx="3" fill="url(#lit)"/>`;
  b += `<ellipse cx="14" cy="9" rx="5" ry="1.8" fill="#fff" opacity="0.7"/>`;
  b += `</g>`;
  return svg(68, 32, b, GRADS.join('') + FX(29));
}
function gem() {
  let b = `<circle cx="24" cy="24" r="22" fill="url(#ember)" opacity="0.65"/><g filter="url(#fx)">`;
  b += `<path d="M24 2 L46 24 L24 46 L2 24Z" fill="url(#bnv)" stroke="#050909" stroke-width="1.8"/>`;
  b += `<path d="M24 9 L39 24 L24 39 L9 24Z" fill="#050a0a" stroke="#1c4a3e" stroke-width="1.2"/>`;
  b += `<path d="M24 13 L35 24 L24 35 L13 24Z" fill="url(#lit)"/>`;
  b += `<path d="M24 13 L29 18 L24 21 L19 18Z" fill="#fff" opacity="0.6"/>`;
  b += `</g>`;
  return svg(48, 48, b, GRADS.join('') + FX(31));
}

// Slider tracks and fills. Vertical 24x600, horizontal 800x28.
function trackV() {
  const H = 600;
  let b = `<g filter="url(#fx)">`;
  b += `<rect x="0" y="0" width="24" height="${H}" fill="url(#rod)"/>`;
  b += `<rect x="8" y="24" width="8" height="${H - 48}" fill="#010404"/>`;
  b += `<rect x="8" y="24" width="1.5" height="${H - 48}" fill="#000"/>`;
  for (let y = 24; y < H - 24; y += 24) {
    b += `<rect x="0" y="${y}" width="8" height="2.2" fill="#020606" opacity="0.8"/>`;
    b += `<rect x="16" y="${y}" width="8" height="2.2" fill="#020606" opacity="0.8"/>`;
    b += `<rect x="1" y="${y + 3}" width="2" height="9" rx="1" fill="#fff" opacity="0.28"/>`;
  }
  // end caps: bone knuckles
  for (const y of [0, H - 24]) {
    b += `<rect x="0" y="${y}" width="24" height="24" rx="8" fill="url(#bn)" stroke="#050909" stroke-width="1.6"/>`;
    b += `<circle cx="12" cy="${y + 12}" r="4.4" fill="#050a0a" stroke="#1c4a3e" stroke-width="1"/>`;
  }
  b += `</g>`;
  return svg(
    24,
    H,
    b,
    GRADS.join('') +
      lin(
        'rod',
        [
          [0, '#050909'],
          [0.2, '#8a9a94'],
          [0.34, '#dfe9e4'],
          [0.5, '#2a3a38'],
          [1, '#050909'],
        ],
        0,
        0,
        1,
        0,
      ) +
      fx('fx', { blur: 0.9, scale: 2.4, grain: 0.14, seed: 33, freq: 1 }),
  );
}
function trackH() {
  const W = 800;
  let b = `<g filter="url(#fx)">`;
  b += `<rect x="0" y="0" width="${W}" height="28" fill="url(#rod)"/>`;
  b += `<rect x="28" y="8" width="${W - 56}" height="12" fill="#010404"/>`;
  for (let x = 28; x < W - 28; x += 28) {
    b += `<rect x="${x}" y="0" width="2.4" height="8" fill="#020606" opacity="0.85"/><rect x="${x}" y="20" width="2.4" height="8" fill="#020606" opacity="0.85"/>`;
    b += `<rect x="${x + 4}" y="1.5" width="10" height="1.8" rx="1" fill="#fff" opacity="0.3"/>`;
  }
  for (const x of [0, W - 28]) {
    b += `<rect x="${x}" y="0" width="28" height="28" rx="10" fill="url(#bnv)" stroke="#050909" stroke-width="1.6"/>`;
    b += `<circle cx="${x + 14}" cy="14" r="5" fill="#050a0a" stroke="#1c4a3e" stroke-width="1.1"/>`;
    b += `<circle cx="${x + 14}" cy="14" r="2" fill="${C.green}" opacity="0.6"/>`;
  }
  b += `</g>`;
  return svg(
    W,
    28,
    b,
    GRADS.join('') +
      lin('rod', [
        [0, '#050909'],
        [0.2, '#8a9a94'],
        [0.34, '#dfe9e4'],
        [0.5, '#2a3a38'],
        [1, '#050909'],
      ]) +
      fx('fx', { blur: 0.9, scale: 2.4, grain: 0.14, seed: 35, freq: 1 }),
  );
}
function fillV() {
  const H = 600;
  let b = `<rect x="6" y="0" width="12" height="${H}" fill="${C.green}" opacity="0.22" filter="url(#bl)"/>`;
  b += `<rect x="8" y="0" width="8" height="${H}" fill="url(#fv)"/>`;
  for (let y = 12; y < H; y += 24)
    b += `<rect x="8" y="${y}" width="8" height="2" fill="${C.pale}" opacity="0.5"/>`;
  b += `<rect x="11" y="0" width="2" height="${H}" fill="#fff" opacity="0.55"/>`;
  return svg(
    24,
    H,
    b,
    blurF('bl', 3) +
      lin(
        'fv',
        [
          [0, '#8ff0c4'],
          [0.5, '#3fae80'],
          [1, '#2f9d78'],
        ],
        0,
        0,
        1,
        0,
      ),
  );
}
function fillH() {
  const W = 800;
  let b = `<rect x="0" y="7" width="${W}" height="14" fill="${C.green}" opacity="0.25" filter="url(#bl)"/>`;
  b += `<rect x="0" y="8" width="${W}" height="12" fill="url(#fh)"/>`;
  for (let x = 14; x < W; x += 28)
    b += `<rect x="${x}" y="8" width="2" height="12" fill="${C.pale}" opacity="0.45"/>`;
  b += `<rect x="0" y="13" width="${W}" height="2" fill="#fff" opacity="0.55"/>`;
  return svg(
    W,
    28,
    b,
    blurF('bl', 3) +
      lin('fh', [
        [0, '#8ff0c4'],
        [0.5, '#3fae80'],
        [1, '#2f9d78'],
      ]),
  );
}

export function renderControls() {
  const o = {};
  for (const s of ['normal', 'hover', 'pressed', 'disabled']) o[`transport-${s}`] = socket(s);
  for (const s of ['normal', 'hover', 'pressed', 'checked', 'disabled'])
    o[`toggle-${s}`] = toggle(s);
  for (const s of ['normal', 'hover', 'pressed', 'playing', 'disabled'])
    o[`play-core-${s}`] = eye(s);
  o['switch-off'] = sw(false);
  o['switch-on'] = sw(true);
  o['thumb-eq-fader'] = bulb(41, false);
  o['thumb-volume'] = bulb(43, true);
  o['thumb-seek'] = gem();
  o['thumb-preamp-vertebra'] = vertebra();
  o['track-eq-vertical'] = trackV();
  o['track-seek'] = trackH();
  o['track-volume'] = trackH();
  o['fill-eq-vertical'] = fillV();
  o['fill-seek'] = fillH();
  o['fill-volume'] = fillH();
  return o;
}
void rad;
