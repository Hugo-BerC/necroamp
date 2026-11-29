import path from 'node:path';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  contrastRatio as rgbContrast,
  parseHexColor,
  readCustomProperties,
} from '@renderer/app/theme/contrast';
import { FOUNDATION_RESOLVED, FOUNDATION_SKIN, FOUNDATION_SKIN_ID } from './foundation-skin';

const tokensCss = readFileSync(
  path.resolve(process.cwd(), 'src/renderer/app/styles/tokens.css'),
  'utf8',
);

const TOKENS = readCustomProperties(tokensCss);

function rawToken(name: string): string | undefined {
  return TOKENS.get(name);
}

function contrastRatio(a: string, b: string): number {
  const ra = parseHexColor(a);
  const rb = parseHexColor(b);
  return ra === undefined || rb === undefined ? 0 : rgbContrast(ra, rb);
}

describe('Foundation skin', () => {
  it('is the embedded, asset-free fallback', () => {
    expect(FOUNDATION_SKIN.id).toBe(FOUNDATION_SKIN_ID);
    expect(FOUNDATION_SKIN.assets).toEqual({});
    expect(FOUNDATION_RESOLVED.assetUrls).toEqual({});
  });

  it('matches the first-paint defaults in tokens.css', () => {
    const { color } = FOUNDATION_SKIN.tokens;
    const pairs: [string, string][] = [
      ['--na-color-app-bg', color.appBg],
      ['--na-color-surface', color.surface],
      ['--na-color-text', color.text],
      ['--na-color-accent', color.accent],
      ['--na-color-focus', color.focus],
      ['--na-color-display-bg', color.displayBg],
      ['--na-color-row-alt', color.rowAlt],
      ['--na-color-row-selected', color.rowSelected],
      ['--na-color-on-row-selected', color.onRowSelected],
    ];
    for (const [name, value] of pairs) {
      expect(rawToken(name)?.toLowerCase(), name).toBe(value.toLowerCase());
    }
  });

  it('keeps readable contrast for text, rows and focus', () => {
    const { color } = FOUNDATION_SKIN.tokens;
    expect(contrastRatio(color.text, color.appBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(color.textMuted, color.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(color.text, color.rowAlt)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(color.onRowSelected, color.rowSelected)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(color.focus, color.surfaceRaised)).toBeGreaterThanOrEqual(3);
  });

  it('fits its base layout into the minimum window (columns and rows)', () => {
    const base = FOUNDATION_SKIN.layout.variants.find((variant) => variant.minWidth === 0);
    expect(base).toBeDefined();
    if (base === undefined) return;
    const fixed = (tracks: typeof base.columns): number =>
      tracks.reduce(
        (sum, track) =>
          sum + (track.kind === 'px' ? track.value : track.kind === 'minmax' ? track.min : 0),
        0,
      );
    const { minSize, titleBar } = FOUNDATION_SKIN.window;
    const width = fixed(base.columns) + (base.columns.length - 1) * base.gap + 2 * base.padding;
    const height = fixed(base.rows) + (base.rows.length - 1) * base.gap + 2 * base.padding;
    expect(width).toBeLessThanOrEqual(minSize.width);
    expect(height).toBeLessThanOrEqual(minSize.height - titleBar.height);
  });
});
