import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { TrackInfo } from '@shared/ipc';
import type { AudioEngine, AudioEngineListener } from '@renderer/audio';
import { STRINGS } from '@renderer/app/strings/en';
import { SkinContext } from '@renderer/app/skin/skin-context';
import { makeTestSkin } from '@renderer/app/skin/skin-fixtures.test.support';
import { createPlayerStore } from '@renderer/stores/player-store';
import { PlayerStoreProvider } from '@renderer/stores/player-store-context';
import { PlayerRegions } from './player-regions.test.support';

const TRACK: TrackInfo = {
  trackId: '11111111-1111-4111-8111-111111111111',
  mediaUrl: 'media://track/11111111-1111-4111-8111-111111111111',
  fileName: 'tone.mp3',
  title: 'Tone',
  artist: 'Unknown artist',
  album: '',
  durationSec: null,
  artworkUrl: null,
  available: true,
};

function setup() {
  let listener: AudioEngineListener | undefined;
  const engine: AudioEngine = {
    load: vi.fn(),
    play: vi.fn(() => Promise.resolve()),
    pause: vi.fn(),
    stop: vi.fn(),
    seek: vi.fn(),
    setVolume: vi.fn(),
    setMuted: vi.fn(),
    subscribe: (l) => {
      listener = l;
      return () => undefined;
    },
    dispose: vi.fn(),
  };
  const store = createPlayerStore(engine, {
    openFiles: () => Promise.resolve({ ok: true, data: { tracks: [TRACK] } }),
  });
  render(
    <PlayerStoreProvider store={store}>
      <PlayerRegions />
    </PlayerStoreProvider>,
  );
  return { engine, store, emit: (e: Parameters<AudioEngineListener>[0]) => listener?.(e) };
}

describe('live player regions', () => {
  it('opens a file and drives the engine through the store with one play-pause toggle', async () => {
    const { engine } = setup();
    const play = screen.getByRole('button', { name: 'Play' });
    expect(play).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(screen.getByRole('button', { name: STRINGS.player.open }));
    expect(await screen.findByText('Tone')).toBeInTheDocument();
    expect(engine.load).toHaveBeenCalledWith(TRACK.mediaUrl);
    expect(engine.play).toHaveBeenCalledOnce();
    // While playing, the same slot shows Pause.
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(engine.pause).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(engine.play).toHaveBeenCalledTimes(2);
  });

  it('shows elapsed and duration and a labelled seek slider', async () => {
    const { emit, engine } = setup();
    await userEvent.click(screen.getByRole('button', { name: STRINGS.player.open }));
    act(() => {
      emit({ type: 'metadata', durationSec: 125 });
      emit({ type: 'time', positionSec: 61 });
    });
    expect(document.querySelector('[data-part="elapsed"]')).toHaveTextContent('1:01');
    expect(document.querySelector('[data-part="duration"]')).toHaveTextContent('2:05');
    const seek = screen.getByRole('slider', { name: STRINGS.player.seek });
    expect(seek).toHaveAttribute('aria-valuetext', '1:01 of 2:05');
    fireEvent.change(seek, { target: { value: '90' } });
    expect(engine.seek).toHaveBeenCalledWith(90);
    // Arrow keys seek 5 s from the current position.
    fireEvent.keyDown(seek, { key: 'ArrowRight' });
    expect(engine.seek).toHaveBeenLastCalledWith(95);
  });

  it('has a volume slider and a mute toggle with aria-pressed', async () => {
    const { engine } = setup();
    const mute = screen.getByRole('button', { name: STRINGS.player.mute });
    expect(mute).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(mute);
    expect(mute).toHaveAttribute('aria-pressed', 'true');
    expect(engine.setMuted).toHaveBeenLastCalledWith(true);
    const volume = screen.getByRole('slider', { name: STRINGS.player.volume });
    fireEvent.change(volume, { target: { value: '40' } });
    expect(engine.setVolume).toHaveBeenLastCalledWith(0.4);
    fireEvent.keyDown(volume, { key: 'PageDown' });
    expect(engine.setVolume).toHaveBeenLastCalledWith(0.3);
  });

  it('announces a fixed error message for a failed file', async () => {
    const { emit } = setup();
    await userEvent.click(screen.getByRole('button', { name: STRINGS.player.open }));
    act(() => {
      emit({ type: 'error', code: 'CORRUPT' });
    });
    expect(screen.getByRole('status')).toHaveTextContent(STRINGS.player.errors.CORRUPT);
  });

  it('renders a knob for volume when the skin asks for one', () => {
    const base = makeTestSkin('knobs');
    const skin = {
      manifest: {
        ...base.manifest,
        controls: {
          ...base.manifest.controls,
          knobs: {
            vol: {
              size: 48,
              capAsset: 'cap',
              indicator: 'dot' as const,
              indicatorColor: 'accent' as const,
              sweepStart: -135,
              sweepEnd: 135,
              ticks: false,
            },
          },
        },
        components: {
          ...base.manifest.components,
          volume: { control: { kind: 'knob' as const, style: 'vol' }, muteButton: null },
        },
      },
      assetUrls: {},
    };
    render(
      <SkinContext.Provider value={skin}>
        <PlayerRegions />
      </SkinContext.Provider>,
    );
    const volume = screen.getByRole('slider', { name: STRINGS.player.volume });
    expect(volume.closest('[data-part="volume-slider-control"]')).toHaveAttribute(
      'data-indicator',
      'dot',
    );
    expect(screen.queryByRole('button', { name: STRINGS.player.mute })).toBeNull();
    // Without a store every control is unavailable.
    expect(screen.getByRole('button', { name: STRINGS.player.open })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(
      within(screen.getByTestId('transport')).getByRole('button', { name: 'Play' }),
    ).toHaveAttribute('aria-disabled', 'true');
  });
});
