import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { expect, REPO_ROOT, test } from './fixtures/launch';
// Demo music pack: open dist-demo/pack/tracks with File > Open folder and play every track.
// The pack is untracked (downloaded audio is never committed), so the suite skips cleanly when it is absent.
// Automated check only: it proves each file loads, reports its duration and advances. It is not a listening check.
const PACK = path.join(REPO_ROOT, 'dist-demo', 'pack');
const TRACKS = path.join(PACK, 'tracks');
const PROVENANCE = path.join(PACK, 'provenance.json');
const AUDIO = 'audio[data-part="audio-source"]';
const ITEM = 'li[data-part="playlist-item"]';
interface PackTrack {
  readonly distributedFileName: string;
  readonly probe: { readonly durationSeconds: number };
}
const present = existsSync(TRACKS) && existsSync(PROVENANCE);
const tracks: readonly PackTrack[] = present
  ? (JSON.parse(readFileSync(PROVENANCE, 'utf8')) as { tracks: PackTrack[] }).tracks
  : [];
async function audio(page: Page) {
  return page.evaluate((selector) => {
    const el = document.querySelector<HTMLAudioElement>(selector);
    if (el === null) throw new Error('audio element missing');
    return {
      paused: el.paused,
      currentTime: el.currentTime,
      duration: el.duration,
      errorCode: el.error?.code ?? null,
    };
  }, AUDIO);
}
test.describe('demo music pack (skipped when dist-demo/pack is absent)', () => {
  test.skip(!present, 'dist-demo/pack is not present');
  test.skip(process.platform === 'darwin', 'macOS has no in-app menu bar; see ADR 0009');
  test.setTimeout(240_000);
  test('opens the folder and plays every track', async ({ app, page }) => {
    await app.evaluate(({ dialog }, selected) => {
      (dialog as unknown as { showOpenDialog: unknown }).showOpenDialog = () =>
        Promise.resolve({ canceled: false, filePaths: [selected] });
    }, TRACKS);
    await page.getByRole('menuitem', { name: 'File', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Open folder…' }).click();
    const rows = page.locator(ITEM);
    await expect(rows).toHaveCount(tracks.length);
    for (const [index, track] of tracks.entries()) {
      await rows.nth(index).locator('[data-part="track-play"]').click();
      await expect
        .poll(async () => (await audio(page)).duration, {
          message: track.distributedFileName,
          timeout: 20_000,
        })
        .toBeGreaterThan(0);
      const state = await audio(page);
      expect(state.errorCode, `${track.distributedFileName} error`).toBeNull();
      expect(
        Math.abs(state.duration - track.probe.durationSeconds),
        `${track.distributedFileName} duration`,
      ).toBeLessThan(1.5);
      await expect
        .poll(async () => (await audio(page)).currentTime, {
          message: `${track.distributedFileName} advances`,
          timeout: 20_000,
        })
        .toBeGreaterThan(0.5);
      expect((await audio(page)).paused, `${track.distributedFileName} playing`).toBe(false);
    }
  });
});
