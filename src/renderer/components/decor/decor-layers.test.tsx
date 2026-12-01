import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { skinManifestSchema, type ResolvedSkin } from '@shared/skins';
import { makeManifest } from '@shared/skins/test-manifest';
import { DecorLayers, decorSizeVars } from './decor-layers';

const URL = 'media://skin/123e4567-e89b-42d3-a456-426614174000';

function skinWith(extra: Record<string, unknown>): ResolvedSkin {
  const m = makeManifest();
  const decor = {
    asset: 'bg',
    target: 'app',
    anchor: 'center',
    offsetX: 0,
    offsetY: 0,
    width: 100,
    height: 50,
    opacity: 1,
    blend: 'normal',
    layer: 'above',
    motion: 'drift',
    ...extra,
  };
  const manifest = skinManifestSchema.parse({ ...m, layout: { ...m.layout, decor: [decor] } });
  return { manifest, assetUrls: { bg: URL } } as unknown as ResolvedSkin;
}

describe('DecorLayers', () => {
  it('renders non-interactive, hidden, unfocusable layers, including above', () => {
    const { container } = render(<DecorLayers skin={skinWith({})} target="app" />);
    const el = container.querySelector('[data-part="decor"]') as HTMLElement;
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.getAttribute('data-layer')).toBe('above');
    expect(el.hasAttribute('tabindex')).toBe(false);
    expect(el.querySelector('button, a, input, [tabindex]')).toBeNull();
  });
  it('uses fixed pixels without sizing and percentages with sizing', () => {
    const fixed = skinWith({}).manifest.layout.decor[0];
    const resp = skinWith({ sizing: { widthPercent: 40, heightPercent: 25, fit: 'contain' } })
      .manifest.layout.decor[0];
    if (!fixed || !resp) throw new Error('missing decor');
    expect(decorSizeVars(fixed)).toEqual({
      '--na-decor-width': '100px',
      '--na-decor-height': '50px',
    });
    expect(decorSizeVars(resp)).toEqual({ '--na-decor-width': '40%', '--na-decor-height': '25%' });
  });
  it('exposes the fit mode for the stylesheet', () => {
    const { container } = render(
      <DecorLayers skin={skinWith({ sizing: { fit: 'cover' } })} target="app" />,
    );
    expect(container.querySelector('[data-part="decor"]')?.getAttribute('data-fit')).toBe('cover');
  });
});
