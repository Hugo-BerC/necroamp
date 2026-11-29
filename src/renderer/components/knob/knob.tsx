import { useRef } from 'react';
import { assetCssUrl, colorRefVar } from '@renderer/components/color-ref';
import type { AssetUrlMap, KnobStyleDef } from '@renderer/components/skin-types';
import { handleRangeKey } from '@renderer/components/slider/slider';
import {
  snapToRange,
  valueToFraction,
  type RangeSpec,
} from '@renderer/components/slider/slider-math';
import { useCssVars } from '@renderer/components/use-css-vars';
import styles from './knob.module.css';

export interface KnobProps extends RangeSpec {
  /** The skin control definition that decides the look. */
  readonly look: KnobStyleDef;
  readonly assetUrls: AssetUrlMap;
  readonly label: string;
  readonly value: number;
  readonly onChange: (value: number) => void;
  readonly valueText?: string;
  readonly disabled?: boolean;
  readonly part?: string;
  readonly id?: string;
}

const TICK_COUNT = 11;

/** Cap rotation in degrees for a value, across the skin's sweep. */
export function knobAngle(value: number, spec: RangeSpec, style: KnobStyleDef): number {
  return style.sweepStart + valueToFraction(value, spec) * (style.sweepEnd - style.sweepStart);
}

/**
 * Rotary knob. Interaction is a vertical native `input type="range"` laid over the cap, so drag
 * up increases, and the keyboard contract equals the slider's. The skin supplies the cap art,
 * size, indicator, ticks and sweep only.
 */
export function Knob({
  look: style,
  assetUrls,
  label,
  value,
  onChange,
  valueText,
  disabled = false,
  part = 'knob',
  id,
  ...range
}: KnobProps) {
  const ref = useRef<HTMLDivElement>(null);
  const spec: RangeSpec = range;
  const current = snapToRange(value, { ...spec, snap: 0 });
  useCssVars(ref, {
    '--na-knob-size': `${style.size}px`,
    '--na-knob-angle': `${knobAngle(current, spec, style)}deg`,
    '--na-knob-start': `${style.sweepStart}deg`,
    '--na-knob-span': `${style.sweepEnd - style.sweepStart}deg`,
    '--na-knob-cap': assetCssUrl(style.capAsset, assetUrls),
    '--na-knob-indicator': colorRefVar(style.indicatorColor),
  });
  const commit = (next: number): void => {
    if (next !== current) {
      onChange(next);
    }
  };
  return (
    <div
      ref={ref}
      className={styles.knob}
      data-part={`${part}-control`}
      data-indicator={style.indicator}
      data-disabled={disabled ? 'true' : undefined}
    >
      {style.ticks ? (
        <span className={styles.ticks} aria-hidden="true">
          {Array.from({ length: TICK_COUNT }, (_, index) => (
            <span key={index} className={styles.tick} />
          ))}
        </span>
      ) : null}
      <span className={styles.cap} aria-hidden="true">
        {style.indicator === 'none' ? null : <span className={styles.indicator} />}
      </span>
      <input
        id={id}
        className={styles.input}
        type="range"
        min={spec.min}
        max={spec.max}
        step={spec.snap ?? spec.keyStep}
        value={current}
        disabled={disabled}
        aria-label={label}
        aria-valuetext={valueText}
        data-part={part}
        onKeyDown={(event) => {
          handleRangeKey(event, current, spec, commit);
        }}
        onChange={(event) => {
          commit(snapToRange(Number(event.currentTarget.value), spec));
        }}
      />
    </div>
  );
}
