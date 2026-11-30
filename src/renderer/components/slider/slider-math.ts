/** Pure value math shared by sliders and knobs. No DOM, no React. */

export interface RangeSpec {
  readonly min: number;
  readonly max: number;
  /** Increment of an arrow key. */
  readonly keyStep: number;
  /** Increment of PageUp and PageDown. */
  readonly pageStep: number;
  /** Pointer and snapping resolution. Defaults to `keyStep`. */
  readonly snap?: number;
}

const DECIMALS = 1000;

/** Clamps into [min, max] and snaps to `snap`. Non-finite input gives `min`. */
export function snapToRange(value: number, spec: RangeSpec): number {
  if (!Number.isFinite(value)) {
    return spec.min;
  }
  const snap = spec.snap ?? spec.keyStep;
  const snapped = snap > 0 ? spec.min + Math.round((value - spec.min) / snap) * snap : value;
  const rounded = Math.round(snapped * DECIMALS) / DECIMALS;
  return Math.min(spec.max, Math.max(spec.min, rounded));
}

/** Position of `value` in [0, 1]. A degenerate range gives 0. */
export function valueToFraction(value: number, spec: Pick<RangeSpec, 'min' | 'max'>): number {
  const span = spec.max - spec.min;
  if (!(span > 0) || !Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, (value - spec.min) / span));
}

export function fractionToValue(fraction: number, spec: RangeSpec): number {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
  return snapToRange(spec.min + clamped * (spec.max - spec.min), spec);
}

/**
 * Value after a key press, or `null` when the key is not a slider key. Up and Right increase,
 * Down and Left decrease, PageUp and PageDown move by `pageStep`, Home and End jump to the ends.
 */
export function valueForKey(key: string, current: number, spec: RangeSpec): number | null {
  switch (key) {
    case 'ArrowUp':
    case 'ArrowRight':
      return snapToRange(current + spec.keyStep, spec);
    case 'ArrowDown':
    case 'ArrowLeft':
      return snapToRange(current - spec.keyStep, spec);
    case 'PageUp':
      return snapToRange(current + spec.pageStep, spec);
    case 'PageDown':
      return snapToRange(current - spec.pageStep, spec);
    case 'Home':
      return spec.min;
    case 'End':
      return spec.max;
    default:
      return null;
  }
}
