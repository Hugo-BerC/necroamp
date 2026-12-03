import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { resolvePackagedLayout } from './layout';
import {
  launchPackaged,
  packagedExecutable,
  harnessExecutable,
  shutdownPackaged,
  stopPackaged,
  type PackagedApp,
  expect,
  test,
} from './launch';

// PACKAGED-EXECUTABLE demo music tests: the app is the electron-builder output, launched with an isolated profile,
// and the demo files are read only from <resources>/demo-music. Neither dist-demo nor any worktree is consulted at run
// time (the demo originals are only used to build the package). Automated checks prove the playlist, selection,
// paused state and that each format decodes and advances in the media element. They do not prove audibility.
interface ManifestTrack {
  readonly file: string;
  readonly title: string;
  readonly format: 'MP3' | 'FLAC' | 'WAV' | 'OGG';
  readonly sha256: string;
  readonly sizeBytes: number;
}
const ITEM = 'li[data-part="playlist-item"]';
const AUDIO = 'audio[data-part="audio-source"]';
const IS_MAC = process.platform === 'darwin';
function demoDir(exe: string): string {
  return path.join(resolvePackagedLayout(exe).resourcesDir, 'demo-music');
}
function readManifest(exe: string): { tracks: ManifestTrack[]; cover: string } {
  return JSON.parse(readFileSync(path.join(demoDir(exe), 'manifest.json'), 'utf8')) as {
    tracks: ManifestTrack[];
    cover: string;
  };
}
const audio = (page: Page) =>
  page.evaluate((selector) => {
    const el = document.querySelector<HTMLAudioElement>(selector);
    if (el === null) throw new Error('audio element missing');
    return {
      paused: el.paused,
      currentTime: el.currentTime,
      duration: el.duration,
      errorCode: el.error?.code ?? null,
      hasSource: el.getAttribute('src') !== null,
    };
  }, AUDIO);
async function pageOf(app: PackagedApp): Promise<Page> {
  const context = app.browser.contexts()[0];
  if (context === undefined) throw new Error('no browser context');
  const page = context.pages()[0] ?? (await context.waitForEvent('page'));
  await page.waitForLoadState('domcontentloaded');
  return page;
}
async function expectSeeded(page: Page, count: number): Promise<void> {
  await expect(page.locator(ITEM)).toHaveCount(count);
  await expect(page.locator(`${ITEM}[aria-current="true"]`)).toHaveAttribute('data-index', '0');
  const state = await audio(page);
  expect(state.paused).toBe(true);
  expect(state.currentTime).toBe(0);
}

test.describe('packaged executable: bundled demo music', () => {
  test.setTimeout(180_000);

  test('resources/demo-music holds the manifest, licences, provenance, evidence, cover and 12 verified tracks', () => {
    const exe = packagedExecutable();
    const dir = demoDir(exe);
    const manifest = readManifest(exe);
    expect(manifest.tracks).toHaveLength(12);
    for (const name of ['LICENSES.md', 'README.md', 'provenance.json', 'manifest.json']) {
      expect(existsSync(path.join(dir, name)), name).toBe(true);
    }
    expect(readFileSync(path.join(dir, 'LICENSES.md'), 'utf8')).toContain('CC0 1.0');
    expect(readdirSync(path.join(dir, 'evidence')).length).toBeGreaterThan(10);
    expect(existsSync(path.join(dir, manifest.cover))).toBe(true);
    expect(new Set(manifest.tracks.map((t) => t.format))).toEqual(
      new Set(['MP3', 'FLAC', 'WAV', 'OGG']),
    );
    for (const track of manifest.tracks) {
      const bytes = readFileSync(path.join(dir, ...track.file.split('/')));
      expect(bytes.length, track.file).toBe(track.sizeBytes);
      expect(createHash('sha256').update(bytes).digest('hex'), track.file).toBe(track.sha256);
    }
  });

  test('first launch seeds 12 tracks with the first selected and nothing playing; relaunch keeps 12; a cleared playlist stays empty', async () => {
    test.skip(IS_MAC, 'macOS has no in-app menu bar; the native menu is not reachable over CDP');
    const first = await launchPackaged([], { firstRun: true });
    const userData = path.join(first.profile, 'user-data');
    let current: PackagedApp = first;
    try {
      let page = await pageOf(current);
      await expectSeeded(page, 12);
      expect(existsSync(path.join(userData, 'demo-seed.json'))).toBe(true);
      await expect(page.locator(`${ITEM}[data-index="0"]`)).toContainText('The World Fell Silent');
      const playlist = JSON.parse(readFileSync(path.join(userData, 'playlist.json'), 'utf8')) as {
        items: { path: string }[];
      };
      // Every persisted path lives in this package's resources/demo-music, never in dist-demo or a worktree.
      const resources = demoDir(harnessExecutable()).toLowerCase();
      for (const item of playlist.items) {
        expect(item.path.toLowerCase().startsWith(resources), item.path).toBe(true);
      }
      await stopPackaged(current);

      current = await launchPackaged([], { firstRun: true, userData });
      page = await pageOf(current);
      await expectSeeded(page, 12);
      await page.getByRole('menuitem', { name: 'File', exact: true }).click();
      await page.getByRole('menuitem', { name: 'Clear playlist' }).click();
      await expect(page.locator(ITEM)).toHaveCount(0);
      await expect
        .poll(
          () =>
            (
              JSON.parse(readFileSync(path.join(userData, 'playlist.json'), 'utf8')) as {
                items: unknown[];
              }
            ).items.length,
        )
        .toBe(0);
      await stopPackaged(current);

      current = await launchPackaged([], { firstRun: true, userData });
      page = await pageOf(current);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator(ITEM)).toHaveCount(0);
      // File > Load demo music restores the samples, once.
      for (let run = 0; run < 2; run += 1) {
        await page.getByRole('menuitem', { name: 'File', exact: true }).click();
        await page.getByRole('menuitem', { name: 'Load demo music' }).click();
        await expectSeeded(page, 12);
      }
    } finally {
      await shutdownPackaged(current);
      rmSync(first.profile, { recursive: true, force: true });
    }
  });

  test('an existing playlist.json is never modified by seeding', async () => {
    const app = await launchPackaged([]);
    try {
      const page = await pageOf(app);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator(ITEM)).toHaveCount(0);
      const file = path.join(app.profile, 'user-data', 'playlist.json');
      expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ schemaVersion: 1, items: [] });
      expect(existsSync(path.join(app.profile, 'user-data', 'demo-seed.json'))).toBe(false);
    } finally {
      await shutdownPackaged(app);
    }
  });

  test('one track per format (MP3, FLAC, WAV, OGG) decodes and plays from resources/demo-music', async () => {
    const app = await launchPackaged([], { firstRun: true });
    try {
      const page = await pageOf(app);
      await expectSeeded(page, 12);
      const manifest = readManifest(harnessExecutable());
      for (const format of ['FLAC', 'OGG', 'MP3', 'WAV'] as const) {
        const index = manifest.tracks.findIndex((t) => t.format === format);
        await page
          .locator(`${ITEM}[data-index="${String(index)}"] [data-part="track-play"]`)
          .click();
        await expect
          .poll(async () => (await audio(page)).duration, {
            message: `${format} duration`,
            timeout: 30_000,
          })
          .toBeGreaterThan(0);
        expect((await audio(page)).errorCode, `${format} error`).toBeNull();
        await expect
          .poll(async () => (await audio(page)).currentTime, {
            message: `${format} advances`,
            timeout: 30_000,
          })
          .toBeGreaterThan(0.5);
        expect((await audio(page)).paused, `${format} playing`).toBe(false);
      }
    } finally {
      await shutdownPackaged(app);
    }
  });
});
