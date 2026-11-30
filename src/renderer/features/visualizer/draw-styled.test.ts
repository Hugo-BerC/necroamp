import { describe, expect, it, vi } from 'vitest';
import { FOUNDATION_SKIN } from '@renderer/app/skin/foundation-skin';
import {
  buildPalette,
  createSpectrumState,
  drawGrid,
  drawNeedles,
  drawStyledSpectrum,
  drawStyledWaveform,
  resolvePaint,
  type SpectrumDef,
  type StyledContext,
  type StyledPalette,
} from './draw-styled';

interface Recorder {
  readonly ctx: StyledContext;
  readonly rects: number[][];
  readonly ops: string[];
}

function recorder(): Recorder {
  const rects: number[][] = [];
  const ops: string[] = [];
  const ctx: StyledContext = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    globalAlpha: 1,
    shadowBlur: 0,
    shadowColor: '',
    lineCap: 'butt',
    fillRect: (x, y, w, h) => rects.push([x, y, w, h]),
    clearRect: () => ops.push('clear'),
    beginPath: () => ops.push('begin'),
    closePath: () => ops.push('close'),
    moveTo: (x, y) => ops.push(`m${x},${y}`),
    lineTo: (x, y) => ops.push(`l${x},${y}`),
    arc: () => ops.push('arc'),
    stroke: () => ops.push('stroke'),
    fill: () => ops.push('fill'),
    createLinearGradient: () => ({ addColorStop: vi.fn() }) as unknown as CanvasGradient,
  };
  return { ctx, rects, ops };
}

const PALETTE: StyledPalette = { spectrum: '#0f0', waveform: '#00f', needle: '#f00', grid: '#888' };
const BASE = FOUNDATION_SKIN.visualization.spectrum;
const spectrum = (over: Partial<SpectrumDef>): SpectrumDef => ({
  ...BASE,
  peakHold: false,
  ...over,
});

describe('drawStyledSpectrum', () => {
  it('draws bars anchored at the bottom and nothing for zero values', () => {
    const { ctx, rects } = recorder();
    drawStyledSpectrum(
      ctx,
      100,
      50,
      [1, 0, 0.5, 2],
      spectrum({ barGap: 1 }),
      PALETTE,
      createSpectrumState(4),
    );
    expect(rects).toEqual([
      [0, 0, 24, 50],
      [50, 25, 24, 25],
      [75, 0, 24, 50],
    ]);
    expect(ctx.fillStyle).toBe('#0f0');
  });

  it('draws mirrored bars around the middle', () => {
    const { ctx, rects } = recorder();
    drawStyledSpectrum(
      ctx,
      10,
      40,
      [1],
      spectrum({ mirror: true, barGap: 0 }),
      PALETTE,
      createSpectrumState(1),
    );
    expect(rects).toEqual([[0, 0, 10, 40]]);
  });

  it('draws segments of the given height', () => {
    const { ctx, rects } = recorder();
    drawStyledSpectrum(
      ctx,
      10,
      50,
      [1],
      spectrum({ style: 'segments', segmentHeight: 4, barGap: 0 }),
      PALETTE,
      createSpectrumState(1),
    );
    expect(rects).toHaveLength(10);
    expect(rects.every((rect) => rect[3] === 4)).toBe(true);
  });

  it('draws a line and dots', () => {
    const line = recorder();
    drawStyledSpectrum(
      line.ctx,
      30,
      10,
      [0, 1, 0.5],
      spectrum({ style: 'line' }),
      PALETTE,
      createSpectrumState(3),
    );
    expect(line.ops).toEqual(['begin', 'm5,10', 'l15,0', 'l25,5', 'stroke']);
    const dots = recorder();
    drawStyledSpectrum(
      dots.ctx,
      30,
      10,
      [0, 1, 0.5],
      spectrum({ style: 'dots' }),
      PALETTE,
      createSpectrumState(3),
    );
    expect(dots.ops.filter((op) => op === 'arc')).toHaveLength(3);
  });

  it('holds peaks and lets them decay', () => {
    const state = createSpectrumState(1);
    const first = recorder();
    drawStyledSpectrum(
      first.ctx,
      10,
      100,
      [1],
      spectrum({ peakHold: true, barGap: 0 }),
      PALETTE,
      state,
    );
    expect(state.peaks[0]).toBe(1);
    const second = recorder();
    drawStyledSpectrum(
      second.ctx,
      10,
      100,
      [0],
      spectrum({ peakHold: true, barGap: 0 }),
      PALETTE,
      state,
    );
    expect(state.peaks[0]).toBeLessThan(1);
    // Only the peak marker is drawn for the silent bar.
    expect(second.rects).toHaveLength(1);
    expect(second.rects[0]?.[3]).toBe(2);
  });

  it('ignores empty data and empty canvases', () => {
    const { ctx, rects, ops } = recorder();
    drawStyledSpectrum(ctx, 10, 10, [], spectrum({}), PALETTE, createSpectrumState(0));
    drawStyledSpectrum(ctx, 0, 10, [1], spectrum({}), PALETTE, createSpectrumState(1));
    drawNeedles(
      ctx,
      10,
      10,
      [],
      { dial: 'd', needleColor: 'accent', sweepStart: -45, sweepEnd: 45, lengthRatio: 1 },
      PALETTE,
      createSpectrumState(0),
    );
    drawStyledWaveform(ctx, 10, 10, [], [], FOUNDATION_SKIN.visualization.waveform, PALETTE);
    expect(rects).toEqual([]);
    expect(ops).toEqual([]);
  });
});

describe('drawNeedles', () => {
  it('draws two needles that move toward the level', () => {
    const state = createSpectrumState(4);
    const { ctx, ops } = recorder();
    const def = {
      dial: 'dial',
      needleColor: 'accent',
      sweepStart: -45,
      sweepEnd: 45,
      lengthRatio: 0.8,
    };
    drawNeedles(ctx, 200, 100, [1, 1, 0, 0], def, PALETTE, state);
    expect(ops.filter((op) => op === 'stroke')).toHaveLength(2);
    expect(state.needles[0]).toBeGreaterThan(0);
    expect(state.needles[1]).toBe(0);
    expect(ctx.strokeStyle).toBe('#f00');
  });
});

describe('drawStyledWaveform', () => {
  const WAVE = FOUNDATION_SKIN.visualization.waveform;

  it('draws columns as vertical strokes with a minimum length', () => {
    const { ctx, ops } = recorder();
    drawStyledWaveform(ctx, 20, 100, [-1, 0, 5], [1, 0, 0.5], { ...WAVE, style: 'line' }, PALETTE);
    expect(ops.slice(0, 3)).toEqual(['begin', 'm0.5,0', 'l0.5,100']);
    expect(ops.slice(3, 5)).toEqual(['m6.5,50', 'l6.5,51']);
    expect(ops.at(-1)).toBe('stroke');
  });

  it('draws a filled band and dots, with glow', () => {
    const filled = recorder();
    drawStyledWaveform(
      filled.ctx,
      20,
      100,
      [-1, -1],
      [1, 1],
      { ...WAVE, style: 'filled', glowRadius: 6 },
      PALETTE,
    );
    expect(filled.ops).toContain('close');
    expect(filled.ops).toContain('fill');
    expect(filled.ctx.shadowBlur).toBe(0);
    const dots = recorder();
    drawStyledWaveform(
      dots.ctx,
      20,
      100,
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      { ...WAVE, style: 'dots' },
      PALETTE,
    );
    expect(dots.ops.filter((op) => op === 'arc')).toHaveLength(2);
  });
});

describe('palette', () => {
  it('resolves hex colors and color references with a fallback', () => {
    const read = (property: string): string =>
      property === '--na-color-accent' ? ' #123456 ' : '';
    expect(resolvePaint('#abcdef', read, '#000')).toBe('#abcdef');
    expect(resolvePaint('accent', read, '#000')).toBe('#123456');
    expect(resolvePaint('glow', read, '#000')).toBe('#000');
    expect(resolvePaint('unknown', read, '#000')).toBe('#000');
  });

  it('builds a vertical gradient from the stops', () => {
    const { ctx } = recorder();
    const gradient = { addColorStop: vi.fn() };
    ctx.createLinearGradient = vi.fn(() => gradient as unknown as CanvasGradient);
    const palette = buildPalette(ctx, 100, FOUNDATION_SKIN.visualization, () => '#111111', '#000');
    expect(palette.spectrum).toBe(gradient);
    expect(gradient.addColorStop).toHaveBeenCalledTimes(2);
    expect(palette.waveform).toBe('#111111');
  });

  it('draws a faint grid', () => {
    const { ctx, ops } = recorder();
    drawGrid(ctx, 100, 40, '#888');
    expect(ops.filter((op) => op.startsWith('m'))).toHaveLength(3);
    expect(ctx.globalAlpha).toBe(1);
  });
});
