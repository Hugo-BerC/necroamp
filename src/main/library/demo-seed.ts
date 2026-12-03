import type { Logger } from '../logging/logger';
import type { DemoMusic } from './demo-music';
import type { PlaylistPersistence } from './playlist-persistence';
/**
 * First-launch seeding policy. Seed only when neither `playlist.json` nor the `demo-seed.json`
 * marker exists. Any existing playlist file (even with zero items, which means the user cleared
 * it, or an unreadable one) and any existing marker mean: never seed, never overwrite.
 */
export function shouldSeedDemo(state: {
  readonly playlistFileExists: boolean;
  readonly markerExists: boolean;
}): boolean {
  return !state.playlistFileExists && !state.markerExists;
}
export interface DemoSeedFs {
  exists(path: string): Promise<boolean>;
  writeFile(path: string, data: string): Promise<void>;
}
export type DemoSeedOutcome = 'seeded' | 'skipped' | 'no-demo' | 'failed';
/**
 * Writes the demo playlist (first track selected, nothing played) and then the marker. Without a
 * demo pack nothing is written, so a later build that has one can still seed.
 */
export async function seedDemoPlaylist(deps: {
  readonly fs: DemoSeedFs;
  readonly playlistFile: string;
  readonly markerFile: string;
  readonly demo: DemoMusic;
  readonly persistence: Pick<PlaylistPersistence, 'save'>;
  readonly log: Logger;
}): Promise<DemoSeedOutcome> {
  const { fs, playlistFile, markerFile, demo, persistence, log } = deps;
  try {
    const state = {
      playlistFileExists: await fs.exists(playlistFile),
      markerExists: await fs.exists(markerFile),
    };
    if (!shouldSeedDemo(state)) return 'skipped';
    const tracks = await demo.listTracks();
    const first = tracks[0];
    if (first === undefined) return 'no-demo';
    const saved = await persistence.save(
      tracks.map((track) => track.path),
      first.path,
    );
    if (!saved) return 'failed';
    await fs.writeFile(markerFile, `${JSON.stringify({ schemaVersion: 1, seeded: true })}\n`);
    return 'seeded';
  } catch {
    log.warn('demo.seed_failed');
    return 'failed';
  }
}
