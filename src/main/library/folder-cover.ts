import { MAX_ARTWORK_BYTES, sniffImageType } from './artwork';

/** Base names tried in priority order, then extensions in priority order. */
const BASE_NAMES = ['cover', 'folder', 'front', 'album'] as const;
const EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const;

interface FsView {
  readdir(dir: string): Promise<string[]>;
  lstat(file: string): Promise<{ isFile(): boolean; size: number }>;
  readFile(file: string): Promise<Uint8Array>;
}
interface PathView {
  dirname(p: string): string;
  join(...parts: string[]): string;
  parse(p: string): { name: string; ext: string };
}

/**
 * Finds a cover image next to an audio file (cover/folder/front/album .jpg/.jpeg/.png/.webp). Only
 * the audio file's own directory is read. Symlinks, oversized files and non-images are ignored,
 * and any file system error yields null.
 */
export function createFolderCoverFinder(deps: {
  readonly fs: FsView;
  readonly path: PathView;
}): (audioFilePath: string) => Promise<Uint8Array | null> {
  const { fs, path } = deps;
  return async (audioFilePath) => {
    try {
      const dir = path.dirname(audioFilePath);
      const rank = (name: string): number => {
        const parsed = path.parse(name);
        const base = BASE_NAMES.indexOf(parsed.name.toLowerCase() as (typeof BASE_NAMES)[number]);
        const ext = EXTENSIONS.indexOf(parsed.ext.toLowerCase() as (typeof EXTENSIONS)[number]);
        return base < 0 || ext < 0 ? -1 : base * EXTENSIONS.length + ext;
      };
      const candidates = (await fs.readdir(dir))
        .map((name) => ({ name, rank: rank(name) }))
        .filter((c) => c.rank >= 0)
        .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
      for (const candidate of candidates) {
        try {
          const file = path.join(dir, candidate.name);
          const info = await fs.lstat(file);
          if (!info.isFile() || info.size < 1 || info.size > MAX_ARTWORK_BYTES) continue;
          const bytes = await fs.readFile(file);
          if (bytes.byteLength <= MAX_ARTWORK_BYTES && sniffImageType(bytes) !== null) return bytes;
        } catch {
          continue;
        }
      }
      return null;
    } catch {
      return null;
    }
  };
}
