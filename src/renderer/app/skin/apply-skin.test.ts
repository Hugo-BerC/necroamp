import { describe, expect, it, vi } from 'vitest';
import type { ResolvedSkin } from '@shared/skins';
import {
  applySkinVariables,
  clearSkinVariables,
  loadSkinFonts,
  skinFontRequests,
  type FontHost,
} from './apply-skin';
import { FOUNDATION_RESOLVED } from './foundation-skin';
import { makeTestSkin } from './skin-fixtures.test.support';

const URL_A = 'media://skin/11111111-1111-4111-8111-111111111111';

function withFont(): ResolvedSkin {
  const base = makeTestSkin('fonted');
  const manifest = {
    ...base.manifest,
    assets: { face: { path: 'assets/fonts/face.woff2', type: 'woff2' as const } },
    tokens: {
      ...base.manifest.tokens,
      font: {
        ...base.manifest.tokens.font,
        display: { families: ['Georgia'], generic: 'serif' as const, fontAsset: 'face' },
        ui: { families: [], generic: 'sans-serif' as const, fontAsset: 'face' },
      },
    },
  };
  return { manifest, assetUrls: { face: URL_A } };
}

describe('applySkinVariables', () => {
  it('sets token custom properties through CSSOM and removes stale ones', () => {
    const root = document.createElement('div');
    const first = applySkinVariables(root, FOUNDATION_RESOLVED, new Set());
    expect(root.style.getPropertyValue('--na-color-accent')).toBe('#5cc8c0');
    expect(first.has('--na-surface-panel-color')).toBe(true);
    // A skin without the `panel` surface drops its properties.
    const skin = makeTestSkin('other');
    const surfaces = {
      app: skin.manifest.surfaces['app'],
      titlebar: skin.manifest.surfaces['titlebar'],
    };
    const next = applySkinVariables(
      root,
      {
        manifest: { ...skin.manifest, surfaces: surfaces as typeof skin.manifest.surfaces },
        assetUrls: {},
      },
      first,
    );
    expect(root.style.getPropertyValue('--na-color-accent')).toBe('#b6e88a');
    expect(root.style.getPropertyValue('--na-surface-panel-color')).toBe('');
    expect(next.has('--na-surface-panel-color')).toBe(false);
    clearSkinVariables(root, next);
    expect(root.style.getPropertyValue('--na-color-accent')).toBe('');
  });

  it('never writes a style attribute string', () => {
    const root = document.createElement('div');
    const spy = vi.spyOn(root, 'setAttribute');
    applySkinVariables(root, FOUNDATION_RESOLVED, new Set());
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('skin fonts', () => {
  it('requests each declared font asset once with its family name', () => {
    expect(skinFontRequests(FOUNDATION_RESOLVED)).toEqual([]);
    expect(skinFontRequests(withFont())).toEqual([{ family: 'na-skin-fonted-face', url: URL_A }]);
  });

  it('adds loaded faces, skips failing ones and releases them', async () => {
    const added: unknown[] = [];
    const host: FontHost = {
      add: (face) => added.push(face),
      delete: (face) => added.splice(added.indexOf(face), 1),
    };
    const face = { load: () => Promise.resolve() } as unknown as FontFace;
    const factory = vi.fn(() => face);
    const { release } = await loadSkinFonts(withFont(), host, factory, 50);
    expect(factory).toHaveBeenCalledWith('na-skin-fonted-face', `url("${URL_A}") format("woff2")`);
    expect(added).toEqual([face]);
    release();
    expect(added).toEqual([]);

    const failing = vi.fn(
      () => ({ load: () => Promise.reject(new Error('x')) }) as unknown as FontFace,
    );
    await loadSkinFonts(withFont(), host, failing, 50);
    expect(added).toEqual([]);
  });

  it('gives up after the budget', async () => {
    vi.useFakeTimers();
    const host: FontHost = { add: vi.fn(), delete: vi.fn() };
    const never = () => ({ load: () => new Promise(() => undefined) }) as unknown as FontFace;
    const pending = loadSkinFonts(withFont(), host, never, 100);
    await vi.advanceTimersByTimeAsync(100);
    await expect(pending).resolves.toHaveProperty('release');
    vi.useRealTimers();
  });

  it('does nothing without a font host', async () => {
    const { release } = await loadSkinFonts(withFont(), undefined, undefined);
    expect(release()).toBeUndefined();
  });
});
