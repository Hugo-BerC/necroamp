import { useEffect, useRef, type RefObject } from 'react';
import {
  WAVEFORM_DEFAULT_COLUMNS,
  bytesToBars,
  bytesToWaveformColumns,
  computeBarEdges,
} from '@shared/audio/visualizer-data';
import { createVisualLoop, type AudioProcessing } from '@renderer/audio';
import type { VisualizationDef } from '@renderer/components/skin-types';
import type { PlayerStore } from '@renderer/stores/player-store';
import {
  buildPalette,
  createSpectrumState,
  drawGrid,
  drawNeedles,
  drawStyledSpectrum,
  drawStyledWaveform,
  type StyledContext,
  type StyledPalette,
} from './draw-styled';

/** Used when a color custom property is missing. Matches the Foundation accent. */
export const FALLBACK_FOREGROUND = '#5cc8c0';

export type VisualizerMode = 'spectrum' | 'waveform';

/** Canvas size before layout is known, and the device pixel ratio cap. */
export const CANVAS_DEFAULT_WIDTH = 256;
export const CANVAS_DEFAULT_HEIGHT = 96;
const MAX_PIXEL_RATIO = 2;

function context2d(canvas: HTMLCanvasElement | null): StyledContext | null {
  // jsdom and some headless modes return null; drawing is then skipped.
  return (canvas?.getContext('2d') as StyledContext | null | undefined) ?? null;
}

/** Fits the backing store to the element size. Returns true when the size changed. */
export function fitCanvas(canvas: HTMLCanvasElement): boolean {
  const ratio = Math.min(MAX_PIXEL_RATIO, Math.max(1, window.devicePixelRatio || 1));
  const width = Math.max(1, Math.round((canvas.clientWidth || CANVAS_DEFAULT_WIDTH) * ratio));
  const height = Math.max(1, Math.round((canvas.clientHeight || CANVAS_DEFAULT_HEIGHT) * ratio));
  if (canvas.width === width && canvas.height === height) {
    return false;
  }
  canvas.width = width;
  canvas.height = height;
  return true;
}

/**
 * Drives the visible canvas from the analyser on requestAnimationFrame. The loop runs only while
 * playback is `playing` and the document is visible. It only reads data and never feeds anything
 * back into playback. A skin change rebuilds the drawing state, never the audio graph.
 */
export function useLiveVisualizer(
  processing: AudioProcessing | null,
  player: PlayerStore | null,
  def: VisualizationDef,
  mode: VisualizerMode,
): RefObject<HTMLCanvasElement | null> {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (processing === null || canvas === null) {
      return;
    }
    const bars = new Float32Array(def.spectrum.bars);
    const columnsMin = new Float32Array(WAVEFORM_DEFAULT_COLUMNS);
    const columnsMax = new Float32Array(WAVEFORM_DEFAULT_COLUMNS);
    const state = createSpectrumState(def.spectrum.bars);
    const minFrameMs = 1000 / def.frameRate - 2;
    let edges: Int32Array | null = null;
    let edgesKey = '';
    let palette: StyledPalette | null = null;
    let lastFrame = -Infinity;

    const refreshPalette = (): void => {
      const ctx = context2d(canvas);
      if (ctx === null) {
        return;
      }
      const style = window.getComputedStyle(canvas);
      palette = buildPalette(
        ctx,
        canvas.height,
        def,
        (property) => style.getPropertyValue(property),
        FALLBACK_FOREGROUND,
      );
    };
    const clear = (): void => {
      context2d(canvas)?.clearRect(0, 0, canvas.width, canvas.height);
    };

    const onFrame = (timestamp: number): void => {
      if (timestamp - lastFrame < minFrameMs) {
        return;
      }
      lastFrame = timestamp;
      const ctx = context2d(canvas);
      if (ctx === null) {
        return;
      }
      if (fitCanvas(canvas) || palette === null) {
        refreshPalette();
      }
      const colors = palette;
      if (colors === null) {
        return;
      }
      const { width, height } = canvas;
      if (mode === 'spectrum') {
        const frequency = processing.getFrequencyData();
        if (frequency === null) {
          return;
        }
        const rate = processing.getSampleRate() ?? 44100;
        const key = `${frequency.length}:${rate}`;
        if (edges === null || key !== edgesKey) {
          edges = computeBarEdges(bars.length, frequency.length, rate);
          edgesKey = key;
        }
        bytesToBars(frequency, edges, bars);
        ctx.clearRect(0, 0, width, height);
        if (def.grid) {
          drawGrid(ctx, width, height, colors.grid);
        }
        if (def.spectrum.style === 'needles' && def.needles !== undefined) {
          drawNeedles(ctx, width, height, bars, def.needles, colors, state);
        } else {
          drawStyledSpectrum(ctx, width, height, bars, def.spectrum, colors, state);
        }
      } else {
        const waveform = processing.getWaveformData();
        if (waveform === null) {
          return;
        }
        bytesToWaveformColumns(waveform, columnsMin, columnsMax);
        ctx.clearRect(0, 0, width, height);
        if (def.grid) {
          drawGrid(ctx, width, height, colors.grid);
        }
        drawStyledWaveform(ctx, width, height, columnsMin, columnsMax, def.waveform, colors);
      }
    };

    fitCanvas(canvas);
    refreshPalette();
    clear();
    const loop = createVisualLoop({ onFrame });
    const onPlayingChange = (value: boolean): void => {
      if (value) {
        refreshPalette();
      } else {
        state.peaks.fill(0);
        state.needles.fill(0);
        clear();
      }
      loop.setPlaying(value);
    };
    onPlayingChange(player?.getState().playback.status === 'playing');
    const unsubscribe =
      player?.subscribe((next, previous) => {
        const now = next.playback.status === 'playing';
        if (now !== (previous.playback.status === 'playing')) {
          onPlayingChange(now);
        }
      }) ?? ((): void => undefined);
    return () => {
      unsubscribe();
      loop.dispose();
    };
  }, [processing, player, def, mode]);
  return canvasRef;
}
