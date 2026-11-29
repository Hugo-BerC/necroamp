import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  REGION_IDS,
  layoutVariantToGrid,
  type RegionId,
  type SkinLayoutVariant,
} from '@shared/skins';
import { useSkin } from './skin-context';
import styles from './layout-engine.module.css';

/** The variant with the largest `minWidth` that is not above `width`. The base variant (0) is the floor. */
export function selectLayoutVariant(
  variants: readonly SkinLayoutVariant[],
  width: number,
): SkinLayoutVariant {
  let best: SkinLayoutVariant | undefined;
  let base: SkinLayoutVariant | undefined;
  for (const variant of variants) {
    if (base === undefined || variant.minWidth < base.minWidth) {
      base = variant;
    }
    if (variant.minWidth <= width && (best === undefined || variant.minWidth > best.minWidth)) {
      best = variant;
    }
  }
  const chosen = best ?? base;
  if (chosen === undefined) {
    throw new Error('A skin layout has at least one variant.');
  }
  return chosen;
}

/** Regions a variant places, in reading order (`REGION_IDS` order), without duplicates. */
export function placedRegions(variant: SkinLayoutVariant): readonly RegionId[] {
  const placed = new Set<string>();
  for (const row of variant.areas) {
    for (const cell of row) {
      placed.add(cell);
    }
  }
  return REGION_IDS.filter((id) => placed.has(id));
}

export interface LayoutEngineProps {
  readonly renderRegion: (id: RegionId) => ReactNode;
  /** Extra content rendered inside the grid container (for example decor layers). */
  readonly children?: ReactNode;
}

function readWidth(element: HTMLElement | null): number {
  const measured = element?.getBoundingClientRect().width ?? 0;
  return measured > 0 ? measured : typeof window === 'undefined' ? 0 : window.innerWidth;
}

/**
 * Places the regions of the active layout variant on a CSS grid. It picks the variant from the
 * container width and writes `grid-template-*` through CSSOM. One set of region components
 * serves every skin: only the descriptor changes.
 */
export function LayoutEngine({ renderRegion, children }: LayoutEngineProps) {
  const skin = useSkin();
  const ref = useRef<HTMLElement | null>(null);
  const [width, setWidth] = useState<number>(() => readWidth(null));
  const variants = skin.manifest.layout.variants;
  const variant = useMemo(() => selectLayoutVariant(variants, width), [variants, width]);

  useEffect(() => {
    const element = ref.current;
    const update = (): void => {
      setWidth(readWidth(element));
    };
    update();
    if (element === null || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => {
        window.removeEventListener('resize', update);
      };
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry !== undefined && entry.contentRect.width > 0) {
        setWidth(entry.contentRect.width);
      }
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    const element = ref.current;
    if (element === null) {
      return;
    }
    const grid = layoutVariantToGrid(variant);
    element.style.setProperty('grid-template-columns', grid.templateColumns);
    element.style.setProperty('grid-template-rows', grid.templateRows);
    element.style.setProperty('grid-template-areas', grid.templateAreas);
    element.style.setProperty('gap', grid.gap);
    element.style.setProperty('padding', grid.padding);
  }, [variant]);

  const regions = placedRegions(variant);
  return (
    <main className={styles.grid} ref={ref} data-part="regions" data-variant-min={variant.minWidth}>
      {regions.map((id) => (
        <RegionSlot key={id} id={id}>
          {renderRegion(id)}
        </RegionSlot>
      ))}
      {children}
    </main>
  );
}

/** Keeps every region a direct, unwrapped-looking grid child that CSS places by `data-slot-region`. */
function RegionSlot({ id, children }: { readonly id: RegionId; readonly children: ReactNode }) {
  return (
    <div className={styles.slot} data-slot-region={id}>
      {children}
    </div>
  );
}
