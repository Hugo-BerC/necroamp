import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { skinToCssVariables } from './css-vars';
import { skinManifestSchema } from './manifest';
import { makeManifest } from './test-manifest';

const URL = 'media://skin/123e4567-e89b-42d3-a456-426614174000';
const SIDES = { top: 8, right: 8, bottom: 8, left: 8 };

function withFrame(extra: Record<string, unknown>, width = 12) {
  const m = makeManifest();
  const frame = {
    asset: 'bg',
    slice: { top: 64, right: 64, bottom: 64, left: 64 },
    width: { top: width, right: width, bottom: width, left: width },
    fill: false,
    ...extra,
  };
  return { ...m, surfaces: { ...m.surfaces, app: { ...m.surfaces.app, frame } } };
}

function withDecor(extra: Record<string, unknown>) {
  const m = makeManifest();
  const decor = {
    asset: 'bg',
    target: 'app',
    anchor: 'center',
    offsetX: 0,
    offsetY: 0,
    width: 100,
    height: 100,
    opacity: 1,
    blend: 'normal',
    layer: 'above',
    motion: 'none',
    ...extra,
  };
  return { ...m, layout: { ...m.layout, decor: [decor] } };
}

describe('frame repeat, outset and width', () => {
  it('keeps existing frames valid and defaults to stretch with no outset', () => {
    const parsed = skinManifestSchema.parse(withFrame({}));
    const vars = skinToCssVariables(parsed, { bg: URL });
    expect(vars['--na-surface-app-frame-repeat']).toBe('stretch');
    expect(vars['--na-surface-app-frame-outset']).toBe('0');
  });
  it.each(['stretch', 'round', 'repeat', 'space'] as const)('emits repeat %s', (repeat) => {
    const parsed = skinManifestSchema.parse(withFrame({ repeat }));
    expect(skinToCssVariables(parsed, { bg: URL })['--na-surface-app-frame-repeat']).toBe(repeat);
  });
  it('rejects an unknown repeat value and out-of-range outset', () => {
    expect(skinManifestSchema.safeParse(withFrame({ repeat: 'url(x)' })).success).toBe(false);
    expect(skinManifestSchema.safeParse(withFrame({ outset: { ...SIDES, top: 33 } })).success).toBe(
      false,
    );
    expect(
      skinManifestSchema.safeParse(withFrame({ outset: { ...SIDES, left: -1 } })).success,
    ).toBe(false);
    expect(skinManifestSchema.safeParse(withFrame({ outset: { top: 1 } })).success).toBe(false);
  });
  it('emits per-side outset in CSS pixels', () => {
    const parsed = skinManifestSchema.parse(
      withFrame({ outset: { top: 1, right: 2, bottom: 3, left: 4 } }),
    );
    expect(skinToCssVariables(parsed, { bg: URL })['--na-surface-app-frame-outset']).toBe(
      '1px 2px 3px 4px',
    );
  });
  it('allows frame width up to 96 and rejects 97; slice stays in image pixels', () => {
    expect(skinManifestSchema.safeParse(withFrame({}, 96)).success).toBe(true);
    expect(skinManifestSchema.safeParse(withFrame({}, 97)).success).toBe(false);
    const parsed = skinManifestSchema.parse(withFrame({}, 96));
    const vars = skinToCssVariables(parsed, { bg: URL });
    expect(vars['--na-surface-app-frame-slice']).toBe('64 64 64 64');
    expect(vars['--na-surface-app-frame-width']).toBe('96px 96px 96px 96px');
  });
  it('only emits enum values or px numbers for any valid frame', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('stretch', 'round', 'repeat', 'space'),
        fc.integer({ min: 0, max: 32 }),
        (repeat, o) => {
          const parsed = skinManifestSchema.parse(
            withFrame({ repeat, outset: { top: o, right: o, bottom: o, left: o } }),
          );
          const vars = skinToCssVariables(parsed, { bg: URL });
          expect(vars['--na-surface-app-frame-outset']).toMatch(/^(\d+px ){3}\d+px$/);
        },
      ),
    );
  });
});

describe('decor sizing', () => {
  it('accepts decor without sizing', () => {
    expect(skinManifestSchema.safeParse(withDecor({})).success).toBe(true);
  });
  it('accepts percent and fit values within bounds', () => {
    const sizing = { widthPercent: 200, heightPercent: 1, fit: 'cover' };
    expect(skinManifestSchema.safeParse(withDecor({ sizing })).success).toBe(true);
  });
  it('rejects out-of-range, unknown and non-integer sizing', () => {
    for (const sizing of [
      { widthPercent: 0 },
      { widthPercent: 201 },
      { heightPercent: 1.5 },
      { fit: 'fill' },
      { extra: 1 },
    ]) {
      expect(skinManifestSchema.safeParse(withDecor({ sizing })).success).toBe(false);
    }
  });
});
