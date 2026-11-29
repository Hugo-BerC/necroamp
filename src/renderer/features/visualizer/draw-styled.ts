/**
 * Skin-driven drawing of the spectrum and the waveform. Pure functions over a small 2D context
 * interface. Nothing here allocates per frame: gradients and buffers are built by the caller when
 * the size or the skin changes. The skin supplies drawing parameters only, never analyser settings.
 */
import type { VisualizationDef } from '@renderer/components/skin-types';

export interface StyledContext {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  globalAlpha: number;
  shadowBlur: number;
  shadowColor: string;
  lineCap: CanvasLineCap;
  fillRect: (x: number, y: number, width: number, height: number) => void;
  clearRect: (x: number, y: number, width: number, height: number) => void;
  beginPath: () => void;
  closePath: () => void;
  moveTo: (x: number, y: number) => void;
  lineTo: (x: number, y: number) => void;
  arc: (x: number, y: number, radius: number, start: number, end: number) => void;
  stroke: () => void;
  fill: () => void;
  createLinearGradient: (x0: number, y0: number, x1: number, y1: number) => CanvasGradient;
}

export type SpectrumDef = VisualizationDef['spectrum'];
export type WaveformDef = VisualizationDef['waveform'];
export type NeedlesDef = NonNullable<VisualizationDef['needles']>;

/** Resolved colors: every manifest color reference is already a concrete CSS color. */
export interface StyledPalette {
  /** Spectrum fill: a vertical gradient from the skin's stops, or a single color. */
  readonly spectrum: string | CanvasGradient;
  readonly waveform: string;
  readonly needle: string;
  readonly grid: string;
}

/** Mutable per-canvas state, allocated once per bar count. */
export interface SpectrumState {
  readonly peaks: Float32Array;
  readonly needles: Float32Array;
}

export function createSpectrumState(bars: number): SpectrumState {
  return { peaks: new Float32Array(bars), needles: new Float32Array(2) };
}

const PEAK_DECAY_PER_FRAME = 0.012;
const NEEDLE_ATTACK = 0.35;
const NEEDLE_RELEASE = 0.08;

function clamp01(value: number): number {
  return value > 1 ? 1 : value > 0 ? value : 0;
}

export function drawGrid(ctx: StyledContext, width: number, height: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  for (let i = 1; i < 4; i += 1) {
    const y = Math.round((height * i) / 4) + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/**
 * Bars, segments, a line or dots, from `bars` values in 0..1. `mirror` draws symmetrically
 * around the middle. Peaks are held in `state` and decay a little each frame.
 */
export function drawStyledSpectrum(
  ctx: StyledContext,
  width: number,
  height: number,
  bars: ArrayLike<number>,
  def: SpectrumDef,
  palette: StyledPalette,
  state: SpectrumState,
): void {
  const count = bars.length;
  if (count === 0 || width <= 0 || height <= 0) {
    return;
  }
  const slot = width / count;
  const gap = Math.min(def.barGap, Math.max(0, slot - 1));
  const barWidth = Math.max(1, slot - gap);
  const base = def.mirror ? height / 2 : height;
  const span = def.mirror ? height / 2 : height;
  ctx.fillStyle = palette.spectrum;
  ctx.strokeStyle = palette.spectrum;
  if (def.style === 'line') {
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
  }
  for (let i = 0; i < count; i += 1) {
    const value = clamp01(bars[i] ?? 0);
    const x = i * slot;
    const h = value * span;
    switch (def.style) {
      case 'segments': {
        const step = def.segmentHeight + 1;
        const lit = Math.floor(h / step);
        for (let s = 0; s < lit; s += 1) {
          const y = base - (s + 1) * step + 1;
          ctx.fillRect(Math.floor(x), y, barWidth, def.segmentHeight);
          if (def.mirror) {
            ctx.fillRect(Math.floor(x), base + s * step, barWidth, def.segmentHeight);
          }
        }
        break;
      }
      case 'dots': {
        const radius = Math.max(1, Math.min(barWidth / 2, 3));
        ctx.beginPath();
        ctx.arc(x + slot / 2, base - Math.max(radius, h), radius, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'line': {
        const px = x + slot / 2;
        const py = base - h;
        if (i === 0) {
          ctx.moveTo(px, py);
        } else {
          ctx.lineTo(px, py);
        }
        break;
      }
      default: {
        // 'bars', and 'needles' when the needle definition is missing.
        if (h > 0) {
          const barHeight = Math.max(1, Math.round(h));
          ctx.fillRect(
            Math.floor(x),
            base - barHeight,
            barWidth,
            def.mirror ? barHeight * 2 : barHeight,
          );
        }
      }
    }
    if (def.peakHold && def.style !== 'line') {
      const held = Math.max(value, (state.peaks[i] ?? 0) - PEAK_DECAY_PER_FRAME);
      state.peaks[i] = held;
      if (held > 0.01) {
        ctx.fillRect(Math.floor(x), Math.round(base - held * span) - 2, barWidth, 2);
      }
    }
  }
  if (def.style === 'line') {
    ctx.stroke();
  }
}

/**
 * Two VU-style needles over a dial drawn by CSS behind the canvas. The left needle follows the
 * lower half of the spectrum, the right one the upper half, with simple attack and release.
 */
export function drawNeedles(
  ctx: StyledContext,
  width: number,
  height: number,
  bars: ArrayLike<number>,
  def: NeedlesDef,
  palette: StyledPalette,
  state: SpectrumState,
): void {
  const count = bars.length;
  if (count === 0 || width <= 0 || height <= 0) {
    return;
  }
  const half = Math.max(1, Math.floor(count / 2));
  for (let meter = 0; meter < 2; meter += 1) {
    let sum = 0;
    const start = meter === 0 ? 0 : half;
    const end = meter === 0 ? half : count;
    for (let i = start; i < end; i += 1) {
      sum += clamp01(bars[i] ?? 0);
    }
    const level = end > start ? sum / (end - start) : 0;
    const previous = state.needles[meter] ?? 0;
    const rate = level > previous ? NEEDLE_ATTACK : NEEDLE_RELEASE;
    const value = previous + (level - previous) * rate;
    state.needles[meter] = value;
    const meterWidth = width / 2;
    const cx = meterWidth * meter + meterWidth / 2;
    const cy = height * 0.95;
    const length = Math.min(meterWidth * 0.5, height * 0.85) * def.lengthRatio;
    const degrees = def.sweepStart + clamp01(value) * (def.sweepEnd - def.sweepStart);
    const radians = (degrees * Math.PI) / 180;
    ctx.strokeStyle = palette.needle;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.sin(radians) * length, cy - Math.cos(radians) * length);
    ctx.stroke();
    ctx.fillStyle = palette.needle;
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Waveform from per-column extremes in -1..1: a line, a filled band or dots. */
export function drawStyledWaveform(
  ctx: StyledContext,
  width: number,
  height: number,
  min: ArrayLike<number>,
  max: ArrayLike<number>,
  def: WaveformDef,
  palette: StyledPalette,
): void {
  const columns = Math.min(min.length, max.length);
  if (columns === 0 || width <= 0 || height <= 0) {
    return;
  }
  const mid = height / 2;
  const slot = width / columns;
  const lo = (c: number): number => Math.min(1, Math.max(-1, min[c] ?? 0));
  const hi = (c: number): number => Math.min(1, Math.max(-1, max[c] ?? 0));
  ctx.strokeStyle = palette.waveform;
  ctx.fillStyle = palette.waveform;
  ctx.lineWidth = def.lineWidth;
  ctx.shadowBlur = def.glowRadius;
  ctx.shadowColor = def.glowRadius > 0 ? palette.waveform : 'transparent';
  if (def.style === 'filled') {
    ctx.beginPath();
    ctx.moveTo(0, mid - hi(0) * mid);
    for (let c = 1; c < columns; c += 1) {
      ctx.lineTo(c * slot + slot / 2, mid - hi(c) * mid);
    }
    for (let c = columns - 1; c >= 0; c -= 1) {
      ctx.lineTo(c * slot + slot / 2, mid - lo(c) * mid);
    }
    ctx.closePath();
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (def.style === 'dots') {
    const radius = Math.max(1, def.lineWidth);
    for (let c = 0; c < columns; c += 2) {
      const value = (hi(c) + lo(c)) / 2;
      ctx.beginPath();
      ctx.arc(c * slot + slot / 2, mid - value * mid, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    for (let c = 0; c < columns; c += 1) {
      const x = Math.floor(c * slot) + 0.5;
      const top = mid - hi(c) * mid;
      const bottom = Math.max(mid - lo(c) * mid, top + 1);
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
    }
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
}

const COLOR_REF_PROPS: Readonly<Record<string, string>> = {
  accent: '--na-color-accent',
  glow: '--na-color-glow',
  text: '--na-color-text',
  textMuted: '--na-color-text-muted',
  displayText: '--na-color-display-text',
  warning: '--na-color-warning',
  danger: '--na-color-danger',
};

/** Turns a manifest paint (hex color or color reference) into a concrete color. */
export function resolvePaint(
  paint: string,
  read: (property: string) => string,
  fallback: string,
): string {
  if (paint.startsWith('#')) {
    return paint;
  }
  const property = COLOR_REF_PROPS[paint];
  const value = property === undefined ? '' : read(property).trim();
  return value === '' ? fallback : value;
}

/** Builds the palette. Call when the skin or the canvas size changes, never per frame. */
export function buildPalette(
  ctx: Pick<StyledContext, 'createLinearGradient'>,
  height: number,
  def: VisualizationDef,
  read: (property: string) => string,
  fallback: string,
): StyledPalette {
  const stops = [...def.spectrum.stops].sort((a, b) => a.at - b.at);
  let spectrum: string | CanvasGradient = resolvePaint(stops[0]?.color ?? 'accent', read, fallback);
  if (stops.length > 1 && height > 0) {
    const gradient = ctx.createLinearGradient(0, height, 0, 0);
    for (const stop of stops) {
      gradient.addColorStop(stop.at, resolvePaint(stop.color, read, fallback));
    }
    spectrum = gradient;
  }
  return {
    spectrum,
    waveform: resolvePaint(def.waveform.color, read, fallback),
    needle: resolvePaint(def.needles?.needleColor ?? 'accent', read, fallback),
    grid: resolvePaint('textMuted', read, fallback),
  };
}
