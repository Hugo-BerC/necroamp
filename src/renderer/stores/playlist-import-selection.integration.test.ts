import { describe, expect, it, vi } from 'vitest';
import type { TrackInfo } from '@shared/ipc';
import { createSeededRandom } from './playlist-ops';
import {
  createPlaylistStore,
  type PlaylistPersistenceClient,
  type PlaylistPlayerPort,
} from './playlist-store';
import type { LibraryClient } from './player-store';

// D-005 regression (docs/testing/skin-engine-qa-report.md): "initial current row is -1". The store
// selects the first available track as soon as files are imported into an empty list, with no
// playback. The e2e recorder saw -1 only because it started before the import IPC resolved.

const uuid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function track(n: number, over: Partial<TrackInfo> = {}): TrackInfo {
  return {
    trackId: uuid(n),
    mediaUrl: `media://track/${uuid(n)}`,
    fileName: `t${String(n)}.wav`,
    title: `Track ${String(n)}`,
    artist: 'Artist',
    album: 'Album',
    durationSec: 1,
    artworkUrl: null,
    available: true,
    ...over,
  };
}

function setup(tracks: TrackInfo[]) {
  const port: PlaylistPlayerPort = {
    playTrack: vi.fn(() => Promise.resolve()),
    stop: vi.fn(),
    loadTrack: vi.fn(),
    unload: vi.fn(),
    isIdle: () => true,
    restart: vi.fn(),
    positionSec: () => 0,
    subscribe: () => () => undefined,
  };
  const library: LibraryClient = {
    openFiles: vi.fn(() => Promise.resolve({ ok: true as const, data: { tracks } })),
  };
  const persistence: PlaylistPersistenceClient = {
    load: vi.fn(() => Promise.resolve({ ok: true as const, items: [] })),
    save: vi.fn(() => Promise.resolve({ ok: true as const })),
  };
  const store = createPlaylistStore(port, library, persistence, {
    random: createSeededRandom(3),
    saveDebounceMs: 500,
  });
  return { store, port };
}

describe('import into an empty playlist (D-005)', () => {
  it('selects and loads the first track without playing it', async () => {
    const { store, port } = setup([track(1), track(2), track(3)]);
    expect(store.getState().current).toBeNull();
    await store.getState().addFiles();
    expect(store.getState().current).toBe(0);
    expect(port.loadTrack).toHaveBeenCalledTimes(1);
    expect(port.playTrack).not.toHaveBeenCalled();
  });

  it('skips unavailable leading items', async () => {
    const { store } = setup([track(1, { available: false }), track(2)]);
    await store.getState().addFiles();
    expect(store.getState().current).toBe(1);
  });

  it('selects nothing when no imported item is available', async () => {
    const { store, port } = setup([track(1, { available: false })]);
    await store.getState().addFiles();
    expect(store.getState().current).toBeNull();
    expect(port.loadTrack).not.toHaveBeenCalled();
  });

  it('keeps the existing selection when more files are added', async () => {
    const { store } = setup([track(1), track(2)]);
    await store.getState().addFiles();
    await store.getState().playIndex(1);
    await store.getState().addFiles();
    expect(store.getState().current).toBe(1);
  });
});
