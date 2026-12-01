import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { skinManifestSchema } from './manifest';
import { makeManifest } from './test-manifest';

const FRAME = {
  asset: 'frame',
  slice: { top: 8, right: 8, bottom: 8, left: 8 },
  width: { top: 8, right: 8, bottom: 8, left: 8 },
  fill: false,
};
function withSlider(extra: Record<string, unknown>) {
  const m = makeManifest();
  return {
    ...m,
    controls: {
      ...m.controls,
      sliders: { ...m.controls.sliders, h: { ...m.controls.sliders.h, ...extra } },
    },
  };
}
function withThumb(extra: Record<string, unknown>) {
  const m = makeManifest();
  const h = m.controls.sliders.h!;
  return withSlider({ thumb: { ...h.thumb, ...extra } });
}
function withButton(extra: Record<string, unknown>) {
  const m = makeManifest();
  return {
    ...m,
    controls: {
      ...m.controls,
      buttons: { ...m.controls.buttons, main: { ...m.controls.buttons.main, ...extra } },
    },
  };
}
const ok = (v: unknown) => skinManifestSchema.safeParse(v).success;

describe('slider raster fields', () => {
  it('accepts the unchanged base manifest', () => {
    expect(ok(makeManifest())).toBe(true);
  });
  it('accepts trackFrame, fillAsset, borders and thumb fit', () => {
    expect(
      ok(
        withSlider({
          trackFrame: { ...FRAME, repeat: 'round' },
          fillAsset: 'frame',
          trackBorder: false,
        }),
      ),
    ).toBe(true);
    expect(ok(withThumb({ fit: 'contain', border: false }))).toBe(true);
  });
  it('rejects bad frame values, unknown fields and non-asset keys', () => {
    expect(ok(withSlider({ trackFrame: { ...FRAME, repeat: 'url(x)' } }))).toBe(false);
    expect(ok(withSlider({ trackFrame: { ...FRAME, width: { ...FRAME.width, top: 97 } } }))).toBe(
      false,
    );
    expect(ok(withSlider({ trackFrame: { ...FRAME, slice: { ...FRAME.slice, top: 0 } } }))).toBe(
      false,
    );
    expect(ok(withSlider({ fillAsset: '../x' }))).toBe(false);
    expect(ok(withSlider({ trackBorder: 'no' }))).toBe(false);
    expect(ok(withSlider({ extra: 1 }))).toBe(false);
    expect(ok(withThumb({ fit: 'cover' }))).toBe(false);
  });
});

describe('button raster fields', () => {
  it('accepts free shape, playingFace, faceFit, border and iconOffset', () => {
    expect(
      ok(
        withButton({
          shape: 'free',
          playingFace: 'frame',
          faceFit: 'contain',
          border: false,
          iconOffset: { x: -16, y: 16 },
        }),
      ),
    ).toBe(true);
  });
  it('rejects out-of-range or malformed values', () => {
    expect(ok(withButton({ iconOffset: { x: 17, y: 0 } }))).toBe(false);
    expect(ok(withButton({ iconOffset: { x: 1 } }))).toBe(false);
    expect(ok(withButton({ faceFit: 'cover' }))).toBe(false);
    expect(ok(withButton({ shape: 'blob' }))).toBe(false);
    expect(ok(withButton({ playingFace: 'a b' }))).toBe(false);
  });
  it('never throws on arbitrary new-field input', () => {
    fc.assert(
      fc.property(fc.anything(), (value) => {
        skinManifestSchema.safeParse(
          withSlider({ trackFrame: value, fillAsset: value, trackBorder: value }),
        );
        skinManifestSchema.safeParse(
          withButton({ iconOffset: value, playingFace: value, faceFit: value }),
        );
      }),
      { numRuns: 100 },
    );
  });
});
