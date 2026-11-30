import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand';
import type { AudioProcessing } from '@renderer/audio';
import { STRINGS } from '@renderer/app/strings/en';
import { SkinContext } from '@renderer/app/skin/skin-context';
import { makeTestSkin } from '@renderer/app/skin/skin-fixtures.test.support';
import { AudioProcessingProvider } from '@renderer/stores/audio-processing-context';
import type { PlayerStore } from '@renderer/stores/player-store';
import { PlayerStoreProvider } from '@renderer/stores/player-store-context';
import { VisualizerRegion } from './visualizer-region';

const fills: string[] = [];
let frameCallbacks: ((t: number) => void)[] = [];
let clock = 0;

function fakeProcessing(active: boolean): AudioProcessing & { readonly disposed: () => boolean } {
  const frequency = new Uint8Array(1024).fill(200);
  const waveform = new Uint8Array(2048).fill(200);
  let disposed = false;
  return {
    ensureReady: () => Promise.resolve(true),
    setEq: () => undefined,
    getEq: () => {
      throw new Error('unused');
    },
    setMasterGain: () => true,
    isGraphActive: () => active,
    getContextStatus: () => 'running',
    subscribeContextStatus: () => () => undefined,
    getFrequencyData: () => (active ? frequency : null),
    getWaveformData: () => (active ? waveform : null),
    getSampleRate: () => 48000,
    dispose: () => {
      disposed = true;
    },
    disposed: () => disposed,
  };
}

function fakePlayer(status: string): PlayerStore {
  // The visualizer reads only `playback.status`; the rest of the state is not needed.
  return createStore(() => ({ playback: { status } })) as unknown as PlayerStore;
}

function runFrame(): void {
  const callbacks = frameCallbacks;
  frameCallbacks = [];
  clock += 40;
  act(() => {
    callbacks.forEach((cb) => {
      cb(clock);
    });
  });
}

beforeEach(() => {
  fills.length = 0;
  frameCallbacks = [];
  vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => frameCallbacks.push(cb));
  vi.stubGlobal('cancelAnimationFrame', () => {
    frameCallbacks = [];
  });
  const gradient = { addColorStop: vi.fn() };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () =>
      ({
        set fillStyle(value: string) {
          fills.push(String(value));
        },
        strokeStyle: '',
        lineWidth: 0,
        globalAlpha: 1,
        shadowBlur: 0,
        shadowColor: '',
        lineCap: 'butt',
        fillRect: vi.fn(),
        clearRect: vi.fn(),
        beginPath: vi.fn(),
        closePath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        arc: vi.fn(),
        stroke: vi.fn(),
        fill: vi.fn(),
        createLinearGradient: () => gradient,
      }) as unknown as CanvasRenderingContext2D,
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Object.defineProperty(document, 'hidden', { value: false, configurable: true });
});

function renderWith(processing: AudioProcessing, player: PlayerStore) {
  return render(
    <AudioProcessingProvider processing={processing}>
      <PlayerStoreProvider store={player}>
        <VisualizerRegion />
      </PlayerStoreProvider>
    </AudioProcessingProvider>,
  );
}

describe('visualizer region', () => {
  it('shows a labelled canvas and schedules nothing without audio processing', () => {
    render(<VisualizerRegion />);
    expect(screen.getByRole('img', { name: STRINGS.visualizer.spectrumDescription })).toBeTruthy();
    expect(frameCallbacks).toHaveLength(0);
  });

  it('toggles between spectrum and waveform when the skin allows it', async () => {
    renderWith(fakeProcessing(true), fakePlayer('idle'));
    const canvas = screen.getByRole('img', { name: STRINGS.visualizer.spectrumDescription });
    expect(canvas).toHaveAttribute('data-part', 'spectrum-canvas');
    await userEvent.click(screen.getByRole('button', { name: STRINGS.visualizer.showWaveform }));
    expect(
      screen.getByRole('img', { name: STRINGS.visualizer.waveformDescription }),
    ).toHaveAttribute('data-part', 'waveform-canvas');
    await userEvent.click(screen.getByRole('button', { name: STRINGS.visualizer.showSpectrum }));
    expect(screen.getByRole('img', { name: STRINGS.visualizer.spectrumDescription })).toBeTruthy();
  });

  it('schedules no frames while not playing', () => {
    renderWith(fakeProcessing(true), fakePlayer('paused'));
    expect(frameCallbacks).toHaveLength(0);
  });

  it('draws frames while playing and stops when playback pauses', () => {
    const player = fakePlayer('playing');
    renderWith(fakeProcessing(true), player);
    expect(frameCallbacks).toHaveLength(1);
    const before = fills.length;
    runFrame();
    expect(fills.length).toBeGreaterThan(before);
    expect(frameCallbacks).toHaveLength(1);
    act(() => {
      player.setState({ playback: { status: 'paused' } } as never);
    });
    expect(frameCallbacks).toHaveLength(0);
  });

  it('starts when playback starts', () => {
    const player = fakePlayer('stopped');
    renderWith(fakeProcessing(true), player);
    act(() => {
      player.setState({ playback: { status: 'playing' } } as never);
    });
    expect(frameCallbacks).toHaveLength(1);
  });

  it('pauses while the document is hidden and resumes when visible', () => {
    renderWith(fakeProcessing(true), fakePlayer('playing'));
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(frameCallbacks).toHaveLength(0);
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(frameCallbacks).toHaveLength(1);
  });

  it('skips drawing data before the audio graph exists', () => {
    renderWith(fakeProcessing(false), fakePlayer('playing'));
    const before = fills.length;
    runFrame();
    expect(fills.length).toBe(before);
  });

  it('cancels the loop on unmount and never disposes the audio processing', () => {
    const processing = fakeProcessing(true);
    const { unmount } = renderWith(processing, fakePlayer('playing'));
    unmount();
    expect(frameCallbacks).toHaveLength(0);
    expect(processing.disposed()).toBe(false);
  });

  it('restarts drawing with the new skin settings on a skin change, keeping the graph', () => {
    const processing = fakeProcessing(true);
    const player = fakePlayer('playing');
    const base = makeTestSkin('viz');
    const skin = {
      manifest: {
        ...base.manifest,
        visualization: {
          ...base.manifest.visualization,
          allowToggle: false,
          defaultMode: 'waveform' as const,
          waveform: { style: 'filled' as const, lineWidth: 2, color: '#b6e88a', glowRadius: 4 },
          frameRate: 30 as const,
        },
      },
      assetUrls: {},
    };
    const view = render(
      <AudioProcessingProvider processing={processing}>
        <PlayerStoreProvider store={player}>
          <VisualizerRegion />
        </PlayerStoreProvider>
      </AudioProcessingProvider>,
    );
    view.rerender(
      <SkinContext.Provider value={skin}>
        <AudioProcessingProvider processing={processing}>
          <PlayerStoreProvider store={player}>
            <VisualizerRegion />
          </PlayerStoreProvider>
        </AudioProcessingProvider>
      </SkinContext.Provider>,
    );
    expect(screen.queryByRole('button', { name: STRINGS.visualizer.showSpectrum })).toBeNull();
    expect(
      screen.getByRole('img', { name: STRINGS.visualizer.waveformDescription }),
    ).toHaveAttribute('data-render', 'filled');
    expect(frameCallbacks).toHaveLength(1);
    runFrame();
    expect(fills).toContain('#b6e88a');
    expect(processing.disposed()).toBe(false);
  });

  it('works without a player store (never playing)', () => {
    render(
      <AudioProcessingProvider processing={fakeProcessing(true)}>
        <VisualizerRegion />
      </AudioProcessingProvider>,
    );
    expect(frameCallbacks).toHaveLength(0);
  });
});
