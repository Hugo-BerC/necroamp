import { z } from 'zod';
import { MAX_ARTWORK_BYTES } from './artwork';
import type { Logger } from '../logging/logger';
import type { DemoTrackInfo } from './track-info';
/**
 * Bundled demo music. The packaged app reads it from `<resources>/demo-music` (electron-builder
 * `extraResources`, staged by scripts/demo-pack/stage-demo.mjs). Nothing here ever looks at a
 * development worktree or at gitignored `dist-demo`.
 */
export const DEMO_MAX_TRACKS = 64;
export const DEMO_MAX_MANIFEST_BYTES = 256 * 1024;
export const DEMO_MARKER_FILE = 'demo-seed.json';
const SAFE_TRACK_FILE = /^tracks\/[A-Za-z0-9][A-Za-z0-9._-]{0,200}\.(mp3|flac|wav|ogg)$/;
const SAFE_COVER_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,100}\.(png|jpe?g|webp)$/;
export const demoManifestSchema = z.strictObject({
  schemaVersion: z.literal(1),
  cover: z.string().regex(SAFE_COVER_FILE),
  tracks: z
    .array(
      z.strictObject({
        file: z
          .string()
          .regex(SAFE_TRACK_FILE)
          .refine((value) => !value.includes('..')),
        title: z.string().min(1).max(256),
        artist: z.string().min(1).max(256),
        format: z.enum(['MP3', 'FLAC', 'WAV', 'OGG']),
        sha256: z.string().regex(/^[0-9a-f]{64}$/),
        sizeBytes: z
          .number()
          .int()
          .positive()
          .max(512 * 1024 * 1024),
      }),
    )
    .min(1)
    .max(DEMO_MAX_TRACKS),
});
export type DemoManifest = z.infer<typeof demoManifestSchema>;
export interface DemoTrack {
  /** Absolute path inside the demo directory. Never leaves main. */
  readonly path: string;
  readonly title: string;
  readonly artist: string;
}
export interface DemoMusicFs {
  readFile(path: string): Promise<Uint8Array>;
}
export interface DemoMusicPathApi {
  join(...parts: string[]): string;
}
export interface DemoMusic {
  /** Tracks in manifest order, or an empty list when this build has no valid demo pack. */
  listTracks(): Promise<readonly DemoTrack[]>;
  /** Display info for a bundled track path (exact match), or null for any other path. */
  describe(path: string): Promise<DemoTrackInfo | null>;
  /** Cover image bytes (at most MAX_ARTWORK_BYTES), or null. */
  readCover(): Promise<Uint8Array | null>;
  /**
   * Maps a persisted path that points into any demo-music/tracks directory (an older install
   * location, or a different AppImage mount) to the current one. Other paths are returned as is.
   */
  remapPath(path: string): Promise<string>;
}
export interface DemoDirInputs {
  readonly isPackaged: boolean;
  readonly appPath: string;
  /** `process.resourcesPath`. Absent outside a packaged Electron run. */
  readonly resourcesPath: string | undefined;
  readonly join: (...parts: string[]) => string;
}
/** Packaged: `<resources>/demo-music`. Unpackaged development: `<app>/build-demo/demo-music`. */
export function resolveDemoDir(inputs: DemoDirInputs): string | null {
  const { isPackaged, appPath, resourcesPath, join } = inputs;
  if (isPackaged) {
    return resourcesPath === undefined || resourcesPath === ''
      ? null
      : join(resourcesPath, 'demo-music');
  }
  return join(appPath, 'build-demo', 'demo-music');
}
/** Parses manifest JSON text. Returns null for anything that is not a valid manifest. */
export function parseDemoManifest(text: string): DemoManifest | null {
  if (text.length > DEMO_MAX_MANIFEST_BYTES) return null;
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  const parsed = demoManifestSchema.safeParse(json);
  if (!parsed.success) return null;
  const files = new Set(parsed.data.tracks.map((track) => track.file));
  return files.size === parsed.data.tracks.length ? parsed.data : null;
}
const PERSISTED_DEMO_PATH = /[\\/]demo-music[\\/]tracks[\\/]([A-Za-z0-9][A-Za-z0-9._-]*)$/;
export function createDemoMusic(deps: {
  readonly fs: DemoMusicFs;
  readonly path: DemoMusicPathApi;
  /** Absolute demo directory, or null when none exists for this run. */
  readonly dir: string | null;
  readonly log: Logger;
}): DemoMusic {
  const { fs, path, dir, log } = deps;
  let cached: Promise<DemoManifest | null> | undefined;
  const manifest = (): Promise<DemoManifest | null> => {
    cached ??= (async () => {
      if (dir === null) return null;
      try {
        const parsed = parseDemoManifest(
          Buffer.from(await fs.readFile(path.join(dir, 'manifest.json'))).toString('utf8'),
        );
        if (parsed === null) log.warn('demo.manifest_invalid');
        return parsed;
      } catch {
        return null; // No demo pack in this build.
      }
    })();
    return cached;
  };
  return {
    async listTracks() {
      const data = await manifest();
      if (data === null || dir === null) return [];
      return data.tracks.map((track) => ({
        path: path.join(dir, ...track.file.split('/')),
        title: track.title,
        artist: track.artist,
      }));
    },
    async readCover() {
      const data = await manifest();
      if (data === null || dir === null) return null;
      try {
        const bytes = await fs.readFile(path.join(dir, data.cover));
        return bytes.byteLength > 0 && bytes.byteLength <= MAX_ARTWORK_BYTES ? bytes : null;
      } catch {
        return null;
      }
    },
    async describe(filePath) {
      const entry = (await this.listTracks()).find((track) => track.path === filePath);
      if (entry === undefined) return null;
      return { title: entry.title, artist: entry.artist, coverPicture: await this.readCover() };
    },
    async remapPath(filePath) {
      const match = PERSISTED_DEMO_PATH.exec(filePath);
      const data = match === null ? null : await manifest();
      const name = match?.[1];
      if (data === null || dir === null || name === undefined) return filePath;
      return data.tracks.some((track) => track.file === `tracks/${name}`)
        ? path.join(dir, 'tracks', name)
        : filePath;
    },
  };
}
