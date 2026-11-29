import type { SkinManifest } from './manifest';

/** Minimum WCAG contrast ratios a skin must meet (ADR 0007 item 4). */
export const CONTRAST_FLOORS = Object.freeze({ text: 4.5, focus: 3 });

type Rgb = readonly [number, number, number];

function parseHex(value: string): Rgb | undefined {
  const m = /^#([0-9a-f]{6})$/i.exec(value);
  const d = m?.[1];
  if (d === undefined) return undefined;
  return [
    Number.parseInt(d.slice(0, 2), 16),
    Number.parseInt(d.slice(2, 4), 16),
    Number.parseInt(d.slice(4, 6), 16),
  ];
}

function luminance([r, g, b]: Rgb): number {
  const lin = (c: number): number => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio of two `#rrggbb` colors. Returns 0 when either is not a valid color. */
export function hexContrast(a: string, b: string): number {
  const ca = parseHex(a);
  const cb = parseHex(b);
  if (ca === undefined || cb === undefined) return 0;
  const la = luminance(ca);
  const lb = luminance(cb);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Token pairs checked at validation: [foreground, background, floor]. */
const PAIRS = [
  ['text', 'appBg', 'text'],
  ['text', 'surface', 'text'],
  ['text', 'surfaceRaised', 'text'],
  ['text', 'surfaceInset', 'text'],
  ['textMuted', 'surface', 'text'],
  ['text', 'rowAlt', 'text'],
  ['onRowSelected', 'rowSelected', 'text'],
  ['displayText', 'displayBg', 'text'],
  ['onAccent', 'accent', 'text'],
  ['focus', 'appBg', 'focus'],
  ['focus', 'surface', 'focus'],
] as const;

/** Paths of color token pairs below their contrast floor. Pure, never throws. */
export function contrastFailures(manifest: SkinManifest): readonly string[] {
  const color: Record<string, string> = manifest.tokens.color;
  const failures: string[] = [];
  for (const [fg, bg, floor] of PAIRS) {
    const a = color[fg];
    const b = color[bg];
    if (a === undefined || b === undefined || hexContrast(a, b) < CONTRAST_FLOORS[floor]) {
      failures.push(`tokens.color.${fg}`);
    }
  }
  return failures;
}
