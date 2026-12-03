import { describe, expect, it, vi } from 'vitest';
import type { TrackInfo } from '@shared/ipc';
import type { LibraryClient, LoadDemoClientResult } from './player-store';
import { createSeededRandom } from './playlist-ops';
import {
  createPlaylistStore,
  type PlaylistPersistenceClient,
  type PlaylistPlayerPort,
} from './playlist-store';
const ID = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const track = (n: number): TrackInfo => ({
  trackId: ID(n),
  mediaUrl: `media://track/${ID(n)}`,
  fileName: `t${String(n)}.mp3`,
  title: `T${String(n)}`,
  artist: '',
  album: '',
  durationSec: 1,
  artworkUrl: null,
  available: true,
});
function setup(restored: TrackInfo[], demo: LoadDemoClientResult | undefined) {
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
  const loadDemo = vi.fn(() => Promise.resolve(demo as LoadDemoClientResult));
  const library: LibraryClient = {
    openFiles: vi.fn(() => Promise.resolve({ ok: true as const, data: { tracks: [] } })),
    ...(demo === undefined ? {} : { loadDemo }),
  };
  const persistence: PlaylistPersistenceClient = {
    load: vi.fn(() => Promise.resolve({ ok: true as const, items: restored })),
    save: vi.fn(() => Promise.resolve({ ok: true as const })),
  };
  const store = createPlaylistStore(port, library, persistence, { random: createSeededRandom(1) });
  return { store, port, loadDemo };
}
const ok = (tracks: TrackInfo[], available = true): LoadDemoClientResult => ({
  ok: true,
  data: { tracks, available },
});
describe('playlist addDemo', () => {
  it('into an empty playlist selects and loads the first track without playing it', async () => {
    const { store, port, loadDemo } = setup([], ok([track(1), track(2)]));
    await store.getState().addDemo();
    expect(loadDemo).toHaveBeenCalledWith({ existingTrackIds: [] });
    expect(store.getState().items).toHaveLength(2);
    expect(store.getState().current).toBe(0);
    expect(port.loadTrack).toHaveBeenCalledWith(track(1));
    expect(port.playTrack).not.toHaveBeenCalled();
  });
  it('keeps the current selection, sends the held ids and appends only what main returns', async () => {
    const { store, port, loadDemo } = setup([track(1)], ok([track(2)]));
    await store.getState().load();
    expect(store.getState().current).toBe(0);
    await store.getState().addDemo();
    expect(loadDemo).toHaveBeenCalledWith({ existingTrackIds: [ID(1)] });
    expect(store.getState().items.map((t) => t.trackId)).toEqual([ID(1), ID(2)]);
    expect(store.getState().current).toBe(0);
    expect(port.playTrack).not.toHaveBeenCalled();
  });
  it('adds nothing when every demo track is already present', async () => {
    const { store } = setup([track(1)], ok([]));
    await store.getState().load();
    await store.getState().addDemo();
    expect(store.getState().items).toHaveLength(1);
    expect(store.getState().notice).toBeNull();
  });
  it('shows a notice when the build has no demo music or the bridge is missing', async () => {
    const none = setup([], ok([], false));
    await none.store.getState().addDemo();
    expect(none.store.getState().notice).toEqual({ code: 'demo-unavailable' });
    const missing = setup([], undefined);
    await missing.store.getState().addDemo();
    expect(missing.store.getState().notice).toEqual({ code: 'open-failed', reason: 'unavailable' });
  });
  it('reports a failed call', async () => {
    const { store } = setup([], { ok: false, reason: 'ipc-error' });
    await store.getState().addDemo();
    expect(store.getState().notice).toEqual({ code: 'open-failed', reason: 'ipc-error' });
  });
});
