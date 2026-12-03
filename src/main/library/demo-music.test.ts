import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  createDemoMusic,
  parseDemoManifest,
  resolveDemoDir,
  type DemoManifest,
} from './demo-music';
const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const HASH = 'a'.repeat(64);
const track = (file: string) => ({
  file,
  title: 'T',
  artist: 'A',
  format: 'MP3' as const,
  sha256: HASH,
  sizeBytes: 10,
});
const manifest = (tracks: ReturnType<typeof track>[]): DemoManifest => ({
  schemaVersion: 1,
  cover: 'cover.png',
  tracks,
});
const text = (value: unknown): string => JSON.stringify(value);
describe('parseDemoManifest', () => {
  it('accepts a valid manifest', () => {
    expect(parseDemoManifest(text(manifest([track('tracks/01-a.mp3')])))).not.toBeNull();
  });
  it.each([
    'tracks/../../evil.mp3',
    '../tracks/a.mp3',
    '/etc/passwd.mp3',
    'C:/x/a.mp3',
    'tracks\\a.mp3',
    'tracks/a/b.mp3',
    'tracks/a.exe',
    'a.mp3',
    'tracks/..mp3.mp3/../x.mp3',
  ])('rejects the unsafe file %s', (file) => {
    expect(parseDemoManifest(text(manifest([track(file)])))).toBeNull();
  });
  it('rejects bad covers, unknown fields, duplicates, empty and oversized lists', () => {
    expect(
      parseDemoManifest(text({ ...manifest([track('tracks/a.mp3')]), cover: '../c.png' })),
    ).toBeNull();
    expect(parseDemoManifest(text({ ...manifest([track('tracks/a.mp3')]), extra: 1 }))).toBeNull();
    expect(
      parseDemoManifest(text(manifest([track('tracks/a.mp3'), track('tracks/a.mp3')]))),
    ).toBeNull();
    expect(parseDemoManifest(text(manifest([])))).toBeNull();
    const many = Array.from({ length: 65 }, (_, i) => track(`tracks/t${String(i)}.mp3`));
    expect(parseDemoManifest(text(manifest(many)))).toBeNull();
    expect(parseDemoManifest('not json')).toBeNull();
    expect(parseDemoManifest('x'.repeat(300 * 1024))).toBeNull();
  });
});
describe('resolveDemoDir', () => {
  it('uses resourcesPath when packaged and never a worktree path', () => {
    expect(
      resolveDemoDir({
        isPackaged: true,
        appPath: '/app',
        resourcesPath: '/res',
        join: path.posix.join,
      }),
    ).toBe('/res/demo-music');
    expect(
      resolveDemoDir({
        isPackaged: true,
        appPath: '/app',
        resourcesPath: undefined,
        join: path.posix.join,
      }),
    ).toBeNull();
    expect(
      resolveDemoDir({
        isPackaged: false,
        appPath: '/app',
        resourcesPath: '/res',
        join: path.posix.join,
      }),
    ).toBe('/app/build-demo/demo-music');
  });
});
function make(files: Record<string, string | Uint8Array>, dir: string | null = '/res/demo-music') {
  return createDemoMusic({
    fs: {
      readFile: (p) => {
        const value = files[p];
        return value === undefined
          ? Promise.reject(new Error('ENOENT'))
          : Promise.resolve(typeof value === 'string' ? Buffer.from(value) : value);
      },
    },
    path: path.posix,
    dir,
    log,
  });
}
describe('createDemoMusic', () => {
  const files = {
    '/res/demo-music/manifest.json': text(
      manifest([track('tracks/01-a.mp3'), track('tracks/02-b.flac')]),
    ),
    '/res/demo-music/cover.png': new Uint8Array([1, 2, 3]),
  };
  it('lists absolute track paths in manifest order', async () => {
    expect((await make(files).listTracks()).map((t) => t.path)).toEqual([
      '/res/demo-music/tracks/01-a.mp3',
      '/res/demo-music/tracks/02-b.flac',
    ]);
  });
  it('returns nothing without a directory, a manifest or with an invalid manifest', async () => {
    expect(await make(files, null).listTracks()).toEqual([]);
    expect(await make({}).listTracks()).toEqual([]);
    expect(await make({ '/res/demo-music/manifest.json': '{}' }).listTracks()).toEqual([]);
  });
  it('describes only exact bundled paths, with title, artist and cover', async () => {
    const demo = make(files);
    expect(await demo.describe('/res/demo-music/tracks/01-a.mp3')).toEqual({
      title: 'T',
      artist: 'A',
      coverPicture: new Uint8Array([1, 2, 3]),
    });
    expect(await demo.describe('/other/01-a.mp3')).toBeNull();
  });
  it('reads the cover only within the artwork size cap', async () => {
    expect(await make(files).readCover()).toEqual(new Uint8Array([1, 2, 3]));
    expect(
      await make({
        ...files,
        '/res/demo-music/cover.png': new Uint8Array(3 * 1024 * 1024),
      }).readCover(),
    ).toBeNull();
    expect(
      await make({
        '/res/demo-music/manifest.json': files['/res/demo-music/manifest.json'],
      }).readCover(),
    ).toBeNull();
  });
  it('remaps persisted demo paths from another location and leaves others alone', async () => {
    const demo = make(files);
    expect(await demo.remapPath('/tmp/.mount_x/resources/demo-music/tracks/01-a.mp3')).toBe(
      '/res/demo-music/tracks/01-a.mp3',
    );
    expect(await demo.remapPath('C:\\Old\\resources\\demo-music\\tracks\\02-b.flac')).toBe(
      '/res/demo-music/tracks/02-b.flac',
    );
    expect(await demo.remapPath('/music/demo-music/tracks/unknown.mp3')).toBe(
      '/music/demo-music/tracks/unknown.mp3',
    );
    expect(await demo.remapPath('/music/a.mp3')).toBe('/music/a.mp3');
    expect(await make({}).remapPath('/x/demo-music/tracks/01-a.mp3')).toBe(
      '/x/demo-music/tracks/01-a.mp3',
    );
  });
});
