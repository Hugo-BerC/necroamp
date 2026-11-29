import { useEffect } from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SkinLayoutVariant } from '@shared/skins';
import { FOUNDATION_RESOLVED, FOUNDATION_SKIN } from './foundation-skin';
import { LayoutEngine, placedRegions, selectLayoutVariant } from './layout-engine';
import { SkinContext } from './skin-context';

function variantAt(minWidth: number): SkinLayoutVariant {
  const found = FOUNDATION_SKIN.layout.variants.find((variant) => variant.minWidth === minWidth);
  if (found === undefined) {
    throw new Error('Foundation variant missing');
  }
  return found;
}

const BASE = variantAt(0);
const WIDE = variantAt(1000);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('selectLayoutVariant', () => {
  it('picks the largest minWidth not above the width, else the base', () => {
    const variants = [WIDE, BASE];
    expect(selectLayoutVariant(variants, 0)).toBe(BASE);
    expect(selectLayoutVariant(variants, 999)).toBe(BASE);
    expect(selectLayoutVariant(variants, 1000)).toBe(WIDE);
    expect(selectLayoutVariant(variants, 4000)).toBe(WIDE);
  });

  it('uses the smallest variant when none fits and throws without variants', () => {
    const narrow = { ...WIDE, minWidth: 500 };
    expect(selectLayoutVariant([WIDE, narrow], 100)).toBe(narrow);
    expect(() => selectLayoutVariant([], 100)).toThrow();
  });
});

describe('placedRegions', () => {
  it('lists each placed region once in reading order', () => {
    expect(placedRegions(BASE)).toEqual([
      'track-info',
      'artwork',
      'transport',
      'seek',
      'volume',
      'visualization',
      'equalizer',
      'playlist',
      'status',
    ]);
  });
});

describe('LayoutEngine', () => {
  it('renders one slot per placed region and writes the grid through CSSOM', () => {
    render(
      <SkinContext.Provider value={FOUNDATION_RESOLVED}>
        <LayoutEngine renderRegion={(id) => <span data-testid={`r-${id}`}>{id}</span>} />
      </SkinContext.Provider>,
    );
    const main = screen.getByRole('main');
    expect(main.querySelectorAll('[data-slot-region]')).toHaveLength(9);
    expect(screen.queryByTestId('r-github')).toBeNull();
    expect(main.style.getPropertyValue('grid-template-areas')).toContain(
      '"artwork track-info visualization"',
    );
    expect(main.style.getPropertyValue('gap')).toMatch(/px$/);
  });

  it('switches variant when the observed width changes and keeps regions mounted', () => {
    let notify: ((entries: { contentRect: { width: number } }[]) => void) | undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: typeof notify) {
          notify = callback;
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
    const mounts: string[] = [];
    function Probe({ id }: { readonly id: string }) {
      // Records a mount per region instance (not per render).
      useMountLog(mounts, id);
      return <span>{id}</span>;
    }
    render(
      <SkinContext.Provider value={FOUNDATION_RESOLVED}>
        <LayoutEngine renderRegion={(id) => <Probe id={id} />} />
      </SkinContext.Provider>,
    );
    const main = screen.getByRole('main');
    act(() => {
      notify?.([{ contentRect: { width: 1200 } }]);
    });
    expect(main.getAttribute('data-variant-min')).toBe('1000');
    expect(main.style.getPropertyValue('grid-template-areas')).toContain(
      '"playlist playlist equalizer"',
    );
    act(() => {
      notify?.([{ contentRect: { width: 820 } }]);
    });
    expect(main.getAttribute('data-variant-min')).toBe('0');
    expect(mounts.filter((id) => id === 'playlist')).toHaveLength(1);
  });
});

function useMountLog(log: string[], id: string): void {
  useEffect(() => {
    log.push(id);
  }, [log, id]);
}
