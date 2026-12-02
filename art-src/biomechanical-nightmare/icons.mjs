// Transport and window icons. Original solid glyphs on a 24 unit grid, optically aligned, no hairlines,
// no texture. Fill is a single high-contrast light tone (#e6efec) so a glyph reads on every key face.
// Feature size is never below 2 units, so each holds up at 20 CSS px.

const INK = '#e6efec';

const wrap = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">${body}</svg>`;
const solid = (d) =>
  `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`;
const line = (d, w = 2.2) =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const bar = (x, y, w, h, r = 1.2) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${INK}"/>`;

export const ICONS = {
  // Right-pointing triangle, nudged one unit right so it looks centred.
  play: wrap(solid('M9 6V18L19 12Z')),
  pause: wrap(bar(5.5, 5, 5, 14) + bar(13.5, 5, 5, 14)),
  stop: wrap(bar(5.5, 5.5, 13, 13, 1.8)),
  previous: wrap(bar(4.5, 5, 3, 14, 1) + solid('M19.2 6.3V17.7L10 12Z')),
  next: wrap(bar(16.5, 5, 3, 14, 1) + solid('M4.8 6.3V17.7L14 12Z')),
  shuffle: wrap(
    line('M3.5 7.5H6.6C10.4 7.5 11.6 16.5 15.4 16.5H17.6') +
      line('M3.5 16.5H6.6C7.9 16.5 8.9 15.8 9.8 14.7') +
      line('M14.2 9.3C15 8.3 16 7.5 17.4 7.5H17.6') +
      solid('M17.4 4.6L21.2 7.5L17.4 10.4Z') +
      solid('M17.4 13.6L21.2 16.5L17.4 19.4Z'),
  ),
  repeat: wrap(
    line('M5 12.4V11.5A3.5 3.5 0 0 1 8.5 8H16.6') +
      line('M19 11.6V12.5A3.5 3.5 0 0 1 15.5 16H7.4') +
      solid('M16.4 4.9L20.4 8L16.4 11.1Z') +
      solid('M7.6 12.9L3.6 16L7.6 19.1Z'),
  ),
  'repeat-one': wrap(
    line('M5 12.4V11.5A3.5 3.5 0 0 1 8.5 8H16.6') +
      line('M19 11.6V12.5A3.5 3.5 0 0 1 15.5 16H7.4') +
      solid('M16.4 4.9L20.4 8L16.4 11.1Z') +
      solid('M7.6 12.9L3.6 16L7.6 19.1Z') +
      line('M10.4 11.2L12.5 9.8V14.4', 1.9),
  ),
  // Eject: solid triangle over a flat bar.
  open: wrap(solid('M12 5.5L19 13.5H5Z') + bar(5, 16, 14, 2.8, 1)),
  volume: wrap(
    solid('M4.6 10V14H8L12.4 17.6V6.4L8 10Z') +
      line('M15.4 9.3A3.7 3.7 0 0 1 15.4 14.7', 2) +
      line('M18 6.6A7.4 7.4 0 0 1 18 17.4', 2),
  ),
  mute: wrap(
    solid('M4.6 10V14H8L12.4 17.6V6.4L8 10Z') + line('M15.6 9.6L20.4 14.4M20.4 9.6L15.6 14.4', 2),
  ),
  clear: wrap(
    line('M5 7H19') +
      line('M9.6 7V5H14.4V7') +
      line('M7 7L7.9 19H16.1L17 7') +
      line('M10.2 10.4V15.6M13.8 10.4V15.6', 1.8),
  ),
  minimize: wrap(bar(6, 16, 12, 2.4, 0.8)),
  maximize: wrap(
    `<rect x="6.6" y="6.6" width="10.8" height="10.8" rx="1" fill="none" stroke="${INK}" stroke-width="2.2"/>`,
  ),
  restore: wrap(
    `<rect x="9.2" y="9.2" width="9" height="9" rx="1" fill="none" stroke="${INK}" stroke-width="2.2"/>` +
      line('M5.8 14.8V6.8H13.8', 2.2),
  ),
  close: wrap(line('M6.4 6.4L17.6 17.6M17.6 6.4L6.4 17.6', 2.4)),
};
