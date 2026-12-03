import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { IPC_CHANNELS } from '@shared/ipc';
import { createMediaRegistry } from '../library/media-registry';
import { createTrackFactory } from '../library/track-info';
import type { SenderEventLike } from '../security/sender-validation';
import { registerPlaylistHandlers } from './playlist-handlers';
import type { IpcMainLike } from './register-handler';
const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const EVENT = { senderFrame: null, sender: {} } as unknown as SenderEventLike;
const ROOT = path.resolve(path.sep, 'app-now', 'resources', 'demo-music', 'tracks');
const OLD = path.resolve(path.sep, 'app-old', 'resources', 'demo-music', 'tracks');
describe('playlist:load with bundled demo paths', () => {
  it('re-points a persisted demo path (and the saved selection) at the current install location', async () => {
    const listeners = new Map<string, (e: SenderEventLike, ...a: unknown[]) => Promise<unknown>>();
    const ipcMain: IpcMainLike = {
      handle: (channel, l) => void listeners.set(channel, l),
      removeHandler: vi.fn(),
    };
    const registry = createMediaRegistry();
    const stat = vi.fn(() => Promise.resolve({ isFile: () => true }));
    registerPlaylistHandlers({
      ipcMain,
      registry,
      tracks: createTrackFactory({ fs: { stat }, path, registry }),
      persistence: {
        load: () => Promise.resolve([]),
        loadState: () =>
          Promise.resolve({
            paths: [path.join(OLD, '01-a.mp3'), path.resolve(path.sep, 'm', 'user.mp3')],
            selectedPath: path.join(OLD, '01-a.mp3'),
          }),
        save: () => Promise.resolve(true),
      },
      remapPath: (p) => Promise.resolve(p.startsWith(OLD) ? path.join(ROOT, path.basename(p)) : p),
      isTrustedSender: () => true,
      log,
    });
    const result = (await (
      listeners.get(IPC_CHANNELS.playlistLoad) as (e: SenderEventLike) => Promise<unknown>
    )(EVENT)) as { ok: true; data: { items: { trackId: string }[]; selectedTrackId?: string } };
    expect(stat).toHaveBeenCalledWith(path.join(ROOT, '01-a.mp3'));
    expect(stat).not.toHaveBeenCalledWith(path.join(OLD, '01-a.mp3'));
    expect(result.data.items).toHaveLength(2);
    expect(result.data.selectedTrackId).toBe(result.data.items[0]?.trackId);
  });
});
