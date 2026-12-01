import { useRef, type KeyboardEvent } from 'react';
import { assetCssUrl, colorRefVar } from '@renderer/components/color-ref';
import type { AssetUrlMap, SliderStyleDef } from '@renderer/components/skin-types';
import { useCssVars } from '@renderer/components/use-css-vars';
import { snapToRange, valueForKey, valueToFraction, type RangeSpec } from './slider-math';
import styles from './slider.module.css';

export interface SliderProps extends RangeSpec {
  /** The skin control definition that decides the look. */
  readonly look: SliderStyleDef;
  readonly assetUrls: AssetUrlMap;
  readonly label: string;
  readonly value: number;
  readonly onChange: (value: number) => void;
  /** Text alternative of the value, for example `1:01 of 2:05` or `+3 dB`. */
  readonly valueText?: string;
  readonly disabled?: boolean;
  readonly part?: string;
  readonly id?: string;
  /** Number of tick marks when the style asks for ticks. */
  readonly tickCount?: number;
}

const DEFAULT_TICKS = 5;
const DEFAULT_SEGMENTS = 12;

/**
 * Applies the contract key steps (arrows, PageUp and PageDown, Home and End) on a native range
 * input. Returns true when the key was handled. Shared by sliders and knobs.
 */
export function handleRangeKey(
  event: KeyboardEvent<HTMLInputElement>,
  current: number,
  spec: RangeSpec,
  commit: (value: number) => void,
): boolean {
  if (event.altKey || event.ctrlKey || event.metaKey) {
    return false;
  }
  const next = valueForKey(event.key, current, spec);
  if (next === null) {
    return false;
  }
  event.preventDefault();
  commit(next);
  return true;
}

/**
 * Horizontal or vertical slider drawn from a skin control definition. The control itself is a
 * native `input type="range"` laid over the artwork, so pointer drag, keyboard use and assistive
 * technology behave the same in every skin. The skin chooses thickness, thumb, track art, fill
 * and ticks only.
 */
export function Slider({
  look: style,
  assetUrls,
  label,
  value,
  onChange,
  valueText,
  disabled = false,
  part = 'slider',
  id,
  tickCount = DEFAULT_TICKS,
  ...range
}: SliderProps) {
  const ref = useRef<HTMLDivElement>(null);
  const spec: RangeSpec = range;
  const current = snapToRange(value, { ...spec, snap: 0 });
  const fraction = valueToFraction(current, spec);
  const segments = style.fill === 'segmented' ? (style.segments ?? DEFAULT_SEGMENTS) : 0;
  const trackArt = assetCssUrl(style.trackAsset, assetUrls);
  const thumbArt = assetCssUrl(style.thumb.asset, assetUrls);
  const fillArt = style.fill === 'solid' ? assetCssUrl(style.fillAsset, assetUrls) : undefined;
  const frameArt = assetCssUrl(style.trackFrame?.asset, assetUrls);
  const frame = frameArt === undefined ? undefined : style.trackFrame;
  useCssVars(ref, {
    ...(frame === undefined
      ? {}
      : {
          '--na-slider-frame-source': frameArt,
          '--na-slider-frame-slice': `${frame.slice.top} ${frame.slice.right} ${frame.slice.bottom} ${frame.slice.left}${frame.fill ? ' fill' : ''}`,
          '--na-slider-frame-width': `${frame.width.top}px ${frame.width.right}px ${frame.width.bottom}px ${frame.width.left}px`,
          '--na-slider-frame-repeat': frame.repeat ?? 'stretch',
          '--na-slider-frame-outset': frame.outset
            ? `${frame.outset.top}px ${frame.outset.right}px ${frame.outset.bottom}px ${frame.outset.left}px`
            : '0',
        }),
    '--na-slider-fill-art': fillArt,
    '--na-slider-thumb-size': style.thumb.fit === 'contain' ? 'contain' : '100% 100%',
    '--na-slider-pos': String(fraction),
    '--na-slider-thickness': `${style.thickness}px`,
    '--na-slider-thumb-w': `${style.thumb.width}px`,
    '--na-slider-thumb-h': `${style.thumb.height}px`,
    '--na-slider-fill-color': colorRefVar(style.fillColor),
    '--na-slider-track': trackArt,
    '--na-slider-thumb-art': thumbArt,
    '--na-slider-thumb-glow': String(style.thumb.glow ?? 0),
    '--na-slider-thumb-glow-color': style.thumb.glowColor ?? 'var(--na-color-glow)',
    '--na-slider-press-scale': String(style.thumb.pressScale ?? 1),
  });
  const commit = (next: number): void => {
    if (next !== current) {
      onChange(next);
    }
  };
  return (
    <div
      ref={ref}
      className={styles.slider}
      data-part={`${part}-control`}
      data-orientation={style.orientation}
      data-fill={style.fill}
      data-thumb={style.thumb.shape}
      data-disabled={disabled ? 'true' : undefined}
      data-has-track-art={trackArt === undefined ? undefined : 'true'}
      data-has-thumb-art={thumbArt === undefined ? undefined : 'true'}
      data-has-fill-art={fillArt === undefined ? undefined : 'true'}
      data-has-frame={frame === undefined ? undefined : 'true'}
      data-track-border={style.trackBorder === false ? 'none' : undefined}
      data-thumb-border={style.thumb.border === false ? 'none' : undefined}
    >
      <span className={styles.track} aria-hidden="true">
        {style.fill === 'solid' ? (
          <span className={styles.fill} data-art={fillArt === undefined ? undefined : 'true'} />
        ) : null}
        {segments > 0 ? (
          <span className={styles.segments}>
            {Array.from({ length: segments }, (_, index) => (
              <span
                key={index}
                className={styles.segment}
                data-lit={fraction > 0 && (index + 0.5) / segments <= fraction ? 'true' : undefined}
              />
            ))}
          </span>
        ) : null}
      </span>
      {style.ticks ? (
        <span className={styles.ticks} aria-hidden="true">
          {Array.from({ length: tickCount }, (_, index) => (
            <span key={index} className={styles.tick} />
          ))}
        </span>
      ) : null}
      <span className={styles.thumb} aria-hidden="true" />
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
        aria-orientation={style.orientation}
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
