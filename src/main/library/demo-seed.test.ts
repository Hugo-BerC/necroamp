import { describe, expect, it, vi } from 'vitest';
import type { DemoMusic } from './demo-music';
import { seedDemoPlaylist, shouldSeedDemo } from './demo-seed';
const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
describe('shouldSeedDemo decision table', () => {
  it.each([
    [false, false, true],
    [true, false, false], // playlist.json exists: non-empty, empty (cleared) or corrupt
    [false, true, false], // marker present
    [true, true, false],
  ])('playlist file %s, marker %s -> seed %s', (playlistFileExists, markerExists, expected) => {
    expect(shouldSeedDemo({ playlistFileExists, markerExists })).toBe(expected);
  });
});
function setup(existing: string[], tracks: string[], saveOk = true) {
  const files = new Set(existing);
  const writes: string[] = [];
  const demo: DemoMusic = {
    listTracks: () => Promise.resolve(tracks.map((path) => ({ path, title: 't', artist: 'a' }))),
    readCover: () => Promise.resolve(null),
    remapPath: (p) => Promise.resolve(p),
    describe: () => Promise.resolve(null),
  };
  const save = vi.fn(() => Promise.resolve(saveOk));
  const run = () =>
    seedDemoPlaylist({
      fs: {
        exists: (p) => Promise.resolve(files.has(p)),
        writeFile: (p) => {
          files.add(p);
          writes.push(p);
          return Promise.resolve();
        },
      },
      playlistFile: '/u/playlist.json',
      markerFile: '/u/demo-seed.json',
      demo,
      persistence: { save },
      log,
    });
  return { run, save, writes };
}
describe('seedDemoPlaylist', () => {
  it('seeds a fresh profile with every track and the first selected, then writes the marker', async () => {
    const { run, save, writes } = setup([], ['/d/a.mp3', '/d/b.flac']);
    expect(await run()).toBe('seeded');
    expect(save).toHaveBeenCalledWith(['/d/a.mp3', '/d/b.flac'], '/d/a.mp3');
    expect(writes).toEqual(['/u/demo-seed.json']);
  });
  it.each([['/u/playlist.json'], ['/u/demo-seed.json'], ['/u/playlist.json', '/u/demo-seed.json']])(
    'never touches the profile when %s exist',
    async (...existing) => {
      const { run, save, writes } = setup(existing, ['/d/a.mp3']);
      expect(await run()).toBe('skipped');
      expect(save).not.toHaveBeenCalled();
      expect(writes).toEqual([]);
    },
  );
  it('does not seed twice on the same profile', async () => {
    const { run, save } = setup([], ['/d/a.mp3']);
    await run();
    expect(await run()).toBe('skipped');
    expect(save).toHaveBeenCalledTimes(1);
  });
  it('writes nothing when the build has no demo pack', async () => {
    const { run, save, writes } = setup([], []);
    expect(await run()).toBe('no-demo');
    expect(save).not.toHaveBeenCalled();
    expect(writes).toEqual([]);
  });
  it('writes no marker when saving the playlist failed, so a later launch can retry', async () => {
    const { run, writes } = setup([], ['/d/a.mp3'], false);
    expect(await run()).toBe('failed');
    expect(writes).toEqual([]);
  });
});
