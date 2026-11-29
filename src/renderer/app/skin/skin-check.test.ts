import { describe, expect, it } from 'vitest';
import type { SkinManifest } from '@shared/skins';
import { FOUNDATION_SKIN } from './foundation-skin';
import { findSkinProblems } from './skin-check';

function edit(change: (m: SkinManifest) => SkinManifest): SkinManifest {
  return change(structuredClone(FOUNDATION_SKIN));
}

describe('findSkinProblems', () => {
  it('accepts Foundation', () => {
    expect(findSkinProblems(FOUNDATION_SKIN)).toEqual([]);
  });

  it.each<[string, (m: SkinManifest) => SkinManifest]>([
    [
      'components.transport.button',
      (m) => ({
        ...m,
        components: { ...m.components, transport: { ...m.components.transport, button: 'nope' } },
      }),
    ],
    [
      'components.seek.control',
      (m) => ({
        ...m,
        components: { ...m.components, seek: { ...m.components.seek, control: 'nope' } },
      }),
    ],
    [
      'components.volume.control',
      (m) => ({
        ...m,
        components: {
          ...m.components,
          volume: { control: { kind: 'knob', style: 'nope' }, muteButton: null },
        },
      }),
    ],
    [
      'components.equalizer.presetButton',
      (m) => ({
        ...m,
        components: {
          ...m.components,
          equalizer: { ...m.components.equalizer, presets: 'cycle-button' },
        },
      }),
    ],
    [
      'surfaces.app',
      (m) => ({ ...m, surfaces: { panel: m.surfaces['panel'] } as SkinManifest['surfaces'] }),
    ],
    [
      'components.equalizer.band.orientation',
      (m) => ({
        ...m,
        components: {
          ...m.components,
          equalizer: { ...m.components.equalizer, band: { kind: 'slider', style: 'seek' } },
        },
      }),
    ],
    [
      'components.seek.control.orientation',
      (m) => ({
        ...m,
        components: { ...m.components, seek: { ...m.components.seek, control: 'band' } },
      }),
    ],
    [
      'layout.variants.base',
      (m) => ({ ...m, layout: { ...m.layout, variants: m.layout.variants.slice(1) } }),
    ],
    [
      'components.regions.track-info',
      (m) => {
        const regions = Object.fromEntries(
          Object.entries(m.components.regions).filter(([id]) => id !== 'track-info'),
        );
        return { ...m, components: { ...m.components, regions } };
      },
    ],
    [
      'controls.knobs.k.capAsset',
      (m) => ({
        ...m,
        controls: {
          ...m.controls,
          knobs: {
            k: {
              size: 40,
              capAsset: 'missing',
              indicator: 'line',
              indicatorColor: 'accent',
              sweepStart: -135,
              sweepEnd: 135,
              ticks: false,
            },
          },
        },
      }),
    ],
  ])('reports %s', (path, change) => {
    expect(findSkinProblems(edit(change))).toContain(path);
  });

  it('reports a variant whose areas do not match its tracks or miss a mandatory region', () => {
    const problems = findSkinProblems(
      edit((m) => {
        const [base, ...rest] = m.layout.variants;
        if (base === undefined) {
          return m;
        }
        return {
          ...m,
          layout: { ...m.layout, variants: [{ ...base, areas: [['playlist']] }, ...rest] },
        };
      }),
    );
    expect(problems).toContain('layout.variants.0.areas');
    expect(problems).toContain('layout.variants.0.mandatory.transport');
  });
});
