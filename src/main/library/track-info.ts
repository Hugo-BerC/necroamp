import type { TrackInfo } from '@shared/ipc';
import { audioTypeFor } from '../protocol/media-handler';
import type { ArtworkStore } from './artwork';
import type { MediaRegistry } from './media-registry';
import type { MetadataReader } from './metadata';
import { UNKNOWN_ARTIST } from './metadata';
import { isLocalAbsolutePath, type PathPlatform } from './local-path';
import { cleanText } from './text';

export interface DemoTrackInfo {
  readonly title: string;
  readonly artist: string;
  readonly coverPicture: Uint8Array | null;
}
export interface TrackFactoryDeps {
  readonly fs: { stat(path: string): Promise<{ isFile(): boolean }> };
  readonly path: { basename(path: string, suffix?: string): string; extname(path: string): string };
  readonly registry: Pick<MediaRegistry, 'issue'>;
  /** Absent in tests that only exercise authorization. Then only file-name info is returned. */
  readonly metadata?: MetadataReader;
  readonly artwork?: Pick<ArtworkStore, 'put'>;
  /** Bundled demo tracks: authoritative title and artist, and a cover for files without one. */
  readonly demoInfo?: { describe(path: string): Promise<DemoTrackInfo | null> };
  /** Platform for localOnly checks. Defaults to the current platform. */
  readonly platform?: PathPlatform;
}

export interface TrackFactory {
  /**
   * Authorizes `filePath` for the media protocol and returns renderer-safe info. Returns null
   * for a path that is not an allowed audio file, and `'full'` when the registry is full.
   * With `allowMissing`, a file that cannot be read yields `available: false` instead of null.
   */
  fromPath(
    filePath: string,
    options?: {
      readonly allowMissing?: boolean;
      readonly localOnly?: boolean;
    },
  ): Promise<TrackInfo | 'full' | null>;
}

/** The single place that turns a main-side path into a `TrackInfo` (and issues its token). */
export function createTrackFactory(deps: TrackFactoryDeps): TrackFactory {
  const { fs, path, registry, metadata, artwork } = deps;
  const platform = deps.platform ?? process.platform;
  return {
    async fromPath(filePath, options) {
      if (typeof filePath !== 'string') return null;
      // Restoration only: reject UNC, device, relative and malformed paths before any fs access.
      if (options?.localOnly === true && !isLocalAbsolutePath(filePath, platform)) return null;
      const extension = path.extname(filePath);
      if (audioTypeFor(extension) === undefined) return null;
      let available = true;
      try {
        if (!(await fs.stat(filePath)).isFile()) available = false;
      } catch {
        available = false;
      }
      if (!available && options?.allowMissing !== true) return null;
      const fileName = cleanText(path.basename(filePath), 255);
      const baseTitle = cleanText(path.basename(filePath, extension), 256);
      if (fileName === '' || baseTitle === '') return null;
      const token = registry.issue(filePath);
      if (token === null) return 'full';
      const info = available && metadata !== undefined ? await metadata(filePath) : null;
      const demo = available ? ((await deps.demoInfo?.describe(filePath)) ?? null) : null;
      const picture = info?.picture ?? demo?.coverPicture ?? null;
      const artToken = picture !== null && artwork !== undefined ? artwork.put(picture) : null;
      const demoTitle = demo === null ? '' : cleanText(demo.title, 256);
      const demoArtist = demo === null ? '' : cleanText(demo.artist, 256);
      return {
        trackId: token,
        mediaUrl: `media://track/${token}`,
        fileName,
        title:
          demoTitle !== ''
            ? demoTitle
            : info !== null && info.title !== ''
              ? info.title
              : baseTitle,
        artist: demoArtist !== '' ? demoArtist : (info?.artist ?? UNKNOWN_ARTIST),
        album: info?.album ?? '',
        durationSec: info?.durationSec ?? null,
        artworkUrl: artToken === null ? null : `media://art/${artToken}`,
        available,
      };
    },
  };
}
