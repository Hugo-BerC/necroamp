import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { TrackInfo } from '@shared/ipc';
import type { AudioEngine } from '@renderer/audio';
import { counterIds, fakeClient } from '@renderer/stores/necrogit-fixtures.test.support';
import { createAppInfoStore, type AppInfoClient } from '@renderer/stores/app-info-store';
import { createNecrogitStore } from '@renderer/stores/necrogit-store';
import { createPlayerPort } from '@renderer/stores/player-port';
import { createPlayerStore } from '@renderer/stores/player-store';
import { createPlaylistStore } from '@renderer/stores/playlist-store';
import { createWorkspaceStore } from '@renderer/stores/workspace-store';
import { AppShell } from './app-shell';
import { FOUNDATION_RESOLVED } from './skin/foundation-skin';
import { activeOf, fakeSkinPort, makeTestSkin, summaryOf } from './skin/skin-fixtures.test.support';
import { createSkinStore } from './skin/skin-store';
import { STRINGS } from './strings/en';

const T = STRINGS.necrogit;

const appInfoClient: AppInfoClient = {
  getAppInfo: () =>
    Promise.resolve({ ok: true, data: { name: 'NecroAmp', version: '9.9.9', platform: 'win32' } }),
};

const uuid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const track: TrackInfo = {
  trackId: uuid(1),
  mediaUrl: `media://track/${uuid(1)}`,
  fileName: 't1.mp3',
  title: 'Song One',
  artist: 'Band',
  album: 'Record',
  durationSec: 100,
  artworkUrl: null,
  available: true,
};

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

function setup() {
  const engine = fakeEngine();
  const library = {
    openFiles: () => Promise.resolve({ ok: true as const, data: { tracks: [track] } }),
  };
  const playerStore = createPlayerStore(engine, library);
  const playlistStore = createPlaylistStore(createPlayerPort(playerStore), library, {
    load: () => Promise.resolve({ ok: true, items: [] }),
    save: () => Promise.resolve({ ok: true }),
  });
  const client = fakeClient();
  const necrogitStore = createNecrogitStore(client, { newId: counterIds() });
  const workspaceStore = createWorkspaceStore();
  const second = makeTestSkin('second');
  const skinStore = createSkinStore(
    fakeSkinPort({
      setActive: () =>
        Promise.resolve({
          ok: true,
          data: { applied: true, active: activeOf(second), persisted: true },
        }),
      list: () =>
        Promise.resolve({
          ok: true,
          data: {
            skins: [summaryOf(FOUNDATION_RESOLVED), summaryOf(second)],
            activeId: 'foundation',
          },
        }),
    }),
  );
  render(
    <AppShell
      appInfoStore={createAppInfoStore(appInfoClient)}
      skinStore={skinStore}
      playerStore={playerStore}
      playlistStore={playlistStore}
      necrogitStore={necrogitStore}
      workspaceStore={workspaceStore}
    />,
  );
  return { engine, playerStore, playlistStore, necrogitStore, workspaceStore, skinStore, client };
}

describe('NecroGit in the app shell', () => {
  it('opens and closes the workspace from the always-present status launcher', async () => {
    setup();
    const status = await screen.findByTestId('status');
    const launcher = within(status).getByRole('button', { name: T.name });
    expect(launcher).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('region', { name: T.name })).toBeNull();

    await userEvent.click(launcher);
    expect(screen.getByRole('region', { name: T.name })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: T.miniPlayerLabel })).toBeInTheDocument();
    expect(document.querySelector('[data-part="shell"]')).toHaveAttribute(
      'data-workspace',
      'necrogit',
    );

    await userEvent.click(screen.getByRole('button', { name: T.close }));
    expect(screen.queryByRole('region', { name: T.name })).toBeNull();
    expect(document.querySelector('[data-part="shell"]')).toHaveAttribute(
      'data-workspace',
      'player',
    );
    // Focus returns to the launcher.
    expect(
      within(await screen.findByTestId('status')).getByRole('button', { name: T.name }),
    ).toHaveFocus();
  });

  it('toggles with Ctrl+Shift+G and from the View menu', async () => {
    const { workspaceStore } = setup();
    await screen.findByTestId('status');
    await userEvent.keyboard('{Control>}{Shift>}g{/Shift}{/Control}');
    expect(workspaceStore.getState().mode).toBe('necrogit');
    await userEvent.keyboard('{Control>}{Shift>}g{/Shift}{/Control}');
    expect(workspaceStore.getState().mode).toBe('player');
    await userEvent.click(await screen.findByRole('menuitem', { name: STRINGS.menu.view }));
    await userEvent.click(screen.getByRole('menuitem', { name: STRINGS.menu.necrogit }));
    expect(workspaceStore.getState().mode).toBe('necrogit');
  });

  it('keeps the player mounted and never touches playback while opening and closing', async () => {
    const { engine, playerStore, playlistStore } = setup();
    await screen.findByTestId('playlist');
    await act(async () => {
      await playlistStore.getState().addFiles();
      await playlistStore.getState().playIndex(0);
    });
    playerStore.getState().setVolume(0.4);
    const main = screen.getByRole('main');
    const playlistRegion = screen.getByTestId('playlist');
    const before = {
      load: vi.mocked(engine.load).mock.calls.length,
      play: vi.mocked(engine.play).mock.calls.length,
      volume: vi.mocked(engine.setVolume).mock.calls.length,
    };
    const playback = playerStore.getState().playback;

    await userEvent.click(
      within(screen.getByTestId('status')).getByRole('button', { name: T.name }),
    );
    // The grid is taken out of layout by CSS only. The same elements stay in the document.
    expect(document.contains(main)).toBe(true);
    expect(document.contains(playlistRegion)).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: T.close }));

    expect(screen.getByTestId('playlist')).toBe(playlistRegion);
    expect(engine.load).toHaveBeenCalledTimes(before.load);
    expect(engine.play).toHaveBeenCalledTimes(before.play);
    expect(engine.setVolume).toHaveBeenCalledTimes(before.volume);
    expect(engine.pause).not.toHaveBeenCalled();
    expect(engine.stop).not.toHaveBeenCalled();
    expect(engine.seek).not.toHaveBeenCalled();
    expect(engine.dispose).not.toHaveBeenCalled();
    expect(playerStore.getState().playback).toBe(playback);
    expect(playerStore.getState().track?.title).toBe('Song One');
    expect(playerStore.getState().playback.volume).toBe(0.4);
  });

  it('drives playback from the mini player through the same player actions', async () => {
    const { engine, playlistStore, workspaceStore } = setup();
    await screen.findByTestId('playlist');
    await act(async () => {
      await playlistStore.getState().addFiles();
      await playlistStore.getState().playIndex(0);
    });
    act(() => {
      workspaceStore.getState().open();
    });
    const strip = screen.getByRole('region', { name: T.miniPlayerLabel });
    expect(within(strip).getByText(/Song One/)).toBeInTheDocument();
    const playCalls = vi.mocked(engine.play).mock.calls.length;
    const pause = within(strip).queryByRole('button', { name: 'Pause' });
    const play = within(strip).queryByRole('button', { name: 'Play' });
    await userEvent.click((pause ?? play) as HTMLElement);
    expect(
      vi.mocked(engine.pause).mock.calls.length +
        (vi.mocked(engine.play).mock.calls.length - playCalls),
    ).toBeGreaterThan(0);
    expect(
      within(strip).getByRole('progressbar', { name: T.miniPlayer.progress }),
    ).toBeInTheDocument();
  });

  it('keeps the open workspace and the repository when the skin changes, without touching audio', async () => {
    const { necrogitStore, skinStore, engine, workspaceStore } = setup();
    await screen.findByTestId('status');
    await necrogitStore.getState().selectRepo('octo', 'hello');
    await necrogitStore.getState().openFile('a.ts');
    await userEvent.click(
      within(screen.getByTestId('status')).getByRole('button', { name: T.name }),
    );
    expect(await screen.findByRole('heading', { level: 3, name: 'a.ts' })).toBeInTheDocument();
    const workspace = screen.getByRole('region', { name: T.name });

    await act(async () => {
      await skinStore.getState().select('second');
    });

    expect(document.querySelector('[data-part="skin-root"]')).toHaveAttribute(
      'data-skin',
      'second',
    );
    expect(workspaceStore.getState().mode).toBe('necrogit');
    expect(screen.getByRole('region', { name: T.name })).toBe(workspace);
    expect(necrogitStore.getState().selection).toEqual({ owner: 'octo', repo: 'hello' });
    expect(necrogitStore.getState().openPath).toBe('a.ts');
    expect(screen.getByRole('heading', { level: 3, name: 'a.ts' })).toBeInTheDocument();
    expect(engine.pause).not.toHaveBeenCalled();
    expect(engine.stop).not.toHaveBeenCalled();
    expect(engine.dispose).not.toHaveBeenCalled();
  });

  it('keeps navigation state across closing and reopening the workspace', async () => {
    const { necrogitStore, workspaceStore, client } = setup();
    await screen.findByTestId('status');
    act(() => {
      workspaceStore.getState().open();
    });
    await act(async () => {
      await necrogitStore.getState().selectRepo('octo', 'hello');
      await necrogitStore.getState().toggleDir('src');
    });
    const requests = vi.mocked(client.listDir).mock.calls.length;
    act(() => {
      workspaceStore.getState().close();
    });
    act(() => {
      workspaceStore.getState().open();
    });
    expect(await screen.findByRole('heading', { name: 'octo/hello' })).toBeInTheDocument();
    expect(screen.getByText('b.ts')).toBeInTheDocument();
    expect(client.listDir).toHaveBeenCalledTimes(requests);
  });

  it('does not embed github.com or any frame', async () => {
    const { workspaceStore } = setup();
    await screen.findByTestId('status');
    act(() => {
      workspaceStore.getState().open();
    });
    expect(document.querySelector('iframe, webview, object, embed')).toBeNull();
  });

  it('shows the launcher without a bridge and keeps the player usable', async () => {
    render(<AppShell appInfoStore={createAppInfoStore(appInfoClient)} />);
    const region = await screen.findByTestId('status');
    expect(within(region).getByRole('button', { name: T.name })).toBeEnabled();
    expect(screen.getByTestId('transport')).toBeInTheDocument();
  });
});
