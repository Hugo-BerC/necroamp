import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { TrackInfo } from '@shared/ipc';
import type { RegionId, ResolvedSkin } from '@shared/skins';
import type { AudioEngine } from '@renderer/audio';
import {
  createAppInfoStore,
  type AppInfoClient,
  type AppInfoClientResult,
} from '@renderer/stores/app-info-store';
import { createEqStore } from '@renderer/stores/eq-store';
import { createPlayerPort } from '@renderer/stores/player-port';
import { createPlayerStore } from '@renderer/stores/player-store';
import { createPlaylistStore } from '@renderer/stores/playlist-store';
import { AppShell, buildMenus } from './app-shell';
import { FOUNDATION_RESOLVED, FOUNDATION_SKIN } from './skin/foundation-skin';
import { activeOf, fakeSkinPort, makeTestSkin, summaryOf } from './skin/skin-fixtures.test.support';
import { placedRegions, selectLayoutVariant } from './skin/layout-engine';
import { createSkinStore } from './skin/skin-store';
import { STRINGS } from './strings/en';

const LOADED: AppInfoClientResult = {
  ok: true,
  data: { name: 'NecroAmp', version: '9.9.9', platform: 'win32' },
};

function appInfo(result: AppInfoClientResult | Promise<AppInfoClientResult> = LOADED) {
  const client: AppInfoClient = { getAppInfo: () => Promise.resolve(result) };
  return createAppInfoStore(client);
}

const uuid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const track = (n: number): TrackInfo => ({
  trackId: uuid(n),
  mediaUrl: `media://track/${uuid(n)}`,
  fileName: `t${String(n)}.mp3`,
  title: `Song ${String(n)}`,
  artist: 'Band',
  album: 'Record',
  durationSec: 100,
  artworkUrl: null,
  available: true,
});

function fakeEngine(): AudioEngine {
  return {
    load: vi.fn(),
    play: vi.fn(() => Promise.resolve()),
    pause: vi.fn(),
    stop: vi.fn(),
    seek: vi.fn(),
    setVolume: vi.fn(),
    setMuted: vi.fn(),
    subscribe: () => () => undefined,
    dispose: vi.fn(),
  };
}

/** A second skin with a different layout: one column, playlist last. */
function otherLayoutSkin(): ResolvedSkin {
  const base = makeTestSkin('stacked');
  return {
    manifest: {
      ...base.manifest,
      layout: {
        decor: [],
        variants: [
          {
            minWidth: 0,
            columns: [{ kind: 'fr' as const, value: 1 }],
            rows: [
              { kind: 'px' as const, value: 40 },
              { kind: 'px' as const, value: 40 },
              { kind: 'px' as const, value: 30 },
              { kind: 'px' as const, value: 30 },
              { kind: 'minmax' as const, min: 100, maxFr: 1 },
            ],
            areas: [
              ['track-info'],
              ['transport'],
              ['seek'],
              ['volume'],
              ['playlist'],
            ] satisfies RegionId[][],
            gap: 4,
            padding: 4,
          },
        ],
      },
    },
    assetUrls: {},
  };
}

describe('AppShell structure', () => {
  it('shows one h1 in the title bar and one labelled region per placed region', async () => {
    render(<AppShell appInfoStore={appInfo()} />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('NecroAmp');
    const variant = selectLayoutVariant(FOUNDATION_SKIN.layout.variants, window.innerWidth);
    for (const id of placedRegions(variant)) {
      const region = screen.getByTestId(id);
      expect(region.tagName).toBe('SECTION');
      expect(screen.getByRole('region', { name: STRINGS.regions[id] })).toBe(region);
    }
    expect(await screen.findByText(/9\.9\.9/)).toBeInTheDocument();
  });

  it('has a main landmark, a menubar and no skin selector region', async () => {
    render(<AppShell appInfoStore={appInfo()} />);
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('menubar', { name: STRINGS.menu.bar })).toBeInTheDocument();
    expect(screen.queryByTestId('skin-selector')).toBeNull();
    expect(screen.queryByTestId('player')).toBeNull();
    await screen.findByText(/9\.9\.9/);
  });

  it('keeps graphical transport buttons with accessible names', async () => {
    render(<AppShell appInfoStore={appInfo()} />);
    const transport = within(screen.getByTestId('transport'));
    for (const name of ['Previous', 'Play', 'Stop', 'Next', STRINGS.player.open]) {
      const button = transport.getByRole('button', { name });
      expect(button.querySelector('svg')).not.toBeNull();
    }
    await screen.findByText(/9\.9\.9/);
  });

  it('shows the bridge state in the status region', async () => {
    render(<AppShell appInfoStore={appInfo({ ok: false, reason: 'rejected' })} />);
    const status = within(screen.getByTestId('status'));
    expect(
      await status.findByText(`${STRINGS.bridgeStatus.failed}. ${STRINGS.bridgeFailure.rejected}`),
    ).toBeInTheDocument();
  });
});

describe('AppShell skins', () => {
  it('opens the skin picker from the in-app View menu', async () => {
    const skinStore = createSkinStore(fakeSkinPort({}));
    render(<AppShell appInfoStore={appInfo()} skinStore={skinStore} />);
    await userEvent.click(await screen.findByRole('menuitem', { name: STRINGS.menu.view }));
    await userEvent.click(screen.getByRole('menuitem', { name: STRINGS.menu.skins }));
    expect(screen.getByRole('dialog', { name: STRINGS.skins.dialogTitle })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('switches skin at runtime without touching playback, the playlist or the equalizer', async () => {
    const engine = fakeEngine();
    const library = {
      openFiles: () =>
        Promise.resolve({ ok: true as const, data: { tracks: [track(1), track(2)] } }),
    };
    const playerStore = createPlayerStore(engine, library);
    const playlistStore = createPlaylistStore(createPlayerPort(playerStore), library, {
      load: () => Promise.resolve({ ok: true, items: [] }),
      save: () => Promise.resolve({ ok: true }),
    });
    const setEq = vi.fn();
    const eqStore = createEqStore({ setEq });
    const other = otherLayoutSkin();
    const skinStore = createSkinStore(
      fakeSkinPort({
        setActive: () =>
          Promise.resolve({
            ok: true,
            data: { applied: true, active: activeOf(other), persisted: true },
          }),
        list: () =>
          Promise.resolve({
            ok: true,
            data: {
              skins: [summaryOf(FOUNDATION_RESOLVED), summaryOf(other)],
              activeId: 'foundation',
            },
          }),
      }),
    );
    render(
      <AppShell
        appInfoStore={appInfo()}
        skinStore={skinStore}
        playerStore={playerStore}
        playlistStore={playlistStore}
        eqStore={eqStore}
      />,
    );
    await screen.findByTestId('playlist');
    await act(async () => {
      await playlistStore.getState().addFiles();
      await playlistStore.getState().playIndex(1);
    });
    playerStore.getState().setVolume(0.4);
    eqStore.getState().applyPreset('Rock');
    const loads = vi.mocked(engine.load).mock.calls.length;
    const plays = vi.mocked(engine.play).mock.calls.length;
    const eqCalls = setEq.mock.calls.length;
    const playlistRegion = screen.getByTestId('playlist');

    await act(async () => {
      await skinStore.getState().select('stacked');
    });

    expect(document.querySelector('[data-part="skin-root"]')).toHaveAttribute(
      'data-skin',
      'stacked',
    );
    // The new layout has no equalizer or visualizer; the playlist region stays the same element.
    expect(screen.queryByTestId('equalizer')).toBeNull();
    expect(screen.getByTestId('playlist')).toBe(playlistRegion);
    expect(engine.load).toHaveBeenCalledTimes(loads);
    expect(engine.play).toHaveBeenCalledTimes(plays);
    expect(engine.pause).not.toHaveBeenCalled();
    expect(engine.stop).not.toHaveBeenCalled();
    expect(engine.dispose).not.toHaveBeenCalled();
    expect(setEq).toHaveBeenCalledTimes(eqCalls);
    expect(playerStore.getState().track?.title).toBe('Song 2');
    expect(playerStore.getState().playback.volume).toBe(0.4);
    expect(eqStore.getState().settings.preset).toBe('Rock');
    expect(playlistStore.getState().items.map((item) => item.title)).toEqual(['Song 1', 'Song 2']);
    expect(document.querySelector('[data-part="now-playing-title"] dd')).toHaveTextContent(
      'Song 2',
    );
  });
});

describe('buildMenus', () => {
  const noop = (): void => undefined;
  const base = {
    hasTracks: false,
    skins: [summaryOf(FOUNDATION_RESOLVED), summaryOf(makeTestSkin('bad'), 'invalid')],
    activeId: 'foundation',
    onOpenFiles: noop,
    onOpenFolder: noop,
    onLoadDemo: noop,
    onClear: noop,
    onSelectSkin: noop,
    onOpenPicker: noop,
  };

  it('builds File and View with radio skins and a disabled Clear without tracks', () => {
    const [file, view] = buildMenus({ ...base, collapsed: false });
    expect(file?.entries.find((entry) => entry.id === 'clear-playlist')).toMatchObject({
      disabled: true,
    });
    const radios = view?.entries.filter((entry) => entry.kind === 'radio') ?? [];
    expect(radios).toHaveLength(2);
    expect(radios[0]).toMatchObject({ checked: true, disabled: false });
    expect(radios[1]).toMatchObject({ checked: false, disabled: true });
  });

  it('collapses both menus into one for compact title bars', () => {
    const menus = buildMenus({ ...base, collapsed: true });
    expect(menus).toHaveLength(1);
    expect(menus[0]?.entries.some((entry) => entry.id === 'open-skin-picker')).toBe(true);
    expect(menus[0]?.entries.some((entry) => entry.id === 'open-files')).toBe(true);
  });
});
