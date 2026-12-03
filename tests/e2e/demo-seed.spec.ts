import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import {
  expect,
  firstWindow,
  launchApp,
  makeUserData,
  test,
  type LaunchedApp,
} from './fixtures/launch';

// First-launch demo music seeding in the development build (out/ + build-demo/demo-music). The e2e
// user-data override disables seeding unless NECROAMP_E2E_SEED_DEMO=1, so every other suite keeps
// starting with an empty playlist. The packaged equivalent is tests/e2e-packaged.
// Automated check only: it proves the playlist, the selection and the paused state, not audibility.
const TRACKS = 12;
const ITEM = 'li[data-part="playlist-item"]';
const SEED_ENV = { NECROAMP_E2E_SEED_DEMO: '1' };
test.skip(process.platform === 'darwin', 'macOS has no in-app menu bar; see ADR 0009');
test.setTimeout(120_000);

async function closeKeepingData(launched: LaunchedApp): Promise<void> {
  const exited = new Promise<void>((resolve) => launched.child.once('exit', () => resolve()));
  await Promise.race([
    launched.app.close().catch(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, 8_000)),
  ]);
  if (launched.child.exitCode === null && launched.child.signalCode === null) {
    await Promise.race([exited, new Promise<void>((resolve) => setTimeout(resolve, 5_000))]);
  }
  if (launched.child.exitCode === null && launched.child.signalCode === null) {
    launched.child.kill('SIGKILL');
    await exited;
  }
}
function removeUserData(dir: string): void {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  } catch {
    // A lingering helper process can hold a file for a moment. A leftover temp directory is harmless.
  }
}
async function start(userData: string): Promise<{ launched: LaunchedApp; page: Page }> {
  const launched = await launchApp(userData, SEED_ENV);
  return { launched, page: await firstWindow(launched.app) };
}
async function audioState(page: Page) {
  return page.evaluate(() => {
    const el = document.querySelector<HTMLAudioElement>('audio[data-part="audio-source"]');
    if (el === null) throw new Error('audio element missing');
    return {
      paused: el.paused,
      currentTime: el.currentTime,
      hasSource: el.getAttribute('src') !== null,
    };
  });
}
async function expectSeeded(page: Page): Promise<void> {
  await expect(page.locator(ITEM)).toHaveCount(TRACKS);
  await expect(page.locator(`${ITEM}[aria-current="true"]`)).toHaveAttribute('data-index', '0');
  const state = await audioState(page);
  expect(state.paused).toBe(true);
  expect(state.currentTime).toBe(0);
}

test.describe('demo music seeding', () => {
  test('first launch seeds 12 tracks with the first selected and nothing playing; relaunch does not duplicate; clear stays empty; Load demo music restores', async () => {
    const userData = makeUserData();
    try {
      let session = await start(userData);
      await expectSeeded(session.page);
      expect(existsSync(path.join(userData, 'demo-seed.json'))).toBe(true);
      // Tracks carry the pack's own title and the original project cover.
      await expect(session.page.locator(`${ITEM}[data-index="0"]`)).toContainText(
        'The World Fell Silent',
      );
      await closeKeepingData(session.launched);

      // Relaunch: same 12, no duplicates.
      session = await start(userData);
      await expectSeeded(session.page);
      // Clear the playlist and quit.
      await session.page.getByRole('menuitem', { name: 'File', exact: true }).click();
      await session.page.getByRole('menuitem', { name: 'Clear playlist' }).click();
      await expect(session.page.locator(ITEM)).toHaveCount(0);
      await expect
        .poll(
          () => JSON.parse(readFileSync(path.join(userData, 'playlist.json'), 'utf8')).items.length,
        )
        .toBe(0);
      await closeKeepingData(session.launched);

      // Relaunch: an intentionally cleared playlist stays cleared.
      session = await start(userData);
      await expect(session.page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(session.page.locator(ITEM)).toHaveCount(0);
      // File > Load demo music restores the samples, selects the first, plays nothing.
      await session.page.getByRole('menuitem', { name: 'File', exact: true }).click();
      await session.page.getByRole('menuitem', { name: 'Load demo music' }).click();
      await expectSeeded(session.page);
      // Running it again adds nothing.
      await session.page.getByRole('menuitem', { name: 'File', exact: true }).click();
      await session.page.getByRole('menuitem', { name: 'Load demo music' }).click();
      await session.page.waitForTimeout(500);
      await expect(session.page.locator(ITEM)).toHaveCount(TRACKS);
      await closeKeepingData(session.launched);
    } finally {
      removeUserData(userData);
    }
  });

  test('an existing playlist.json is never modified by seeding', async () => {
    const userData = makeUserData();
    const body = JSON.stringify({ schemaVersion: 1, items: [] });
    try {
      const { writeFileSync } = await import('node:fs');
      writeFileSync(path.join(userData, 'playlist.json'), body);
      const session = await start(userData);
      await expect(session.page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(session.page.locator(ITEM)).toHaveCount(0);
      await closeKeepingData(session.launched);
      expect(readFileSync(path.join(userData, 'playlist.json'), 'utf8')).toBe(body);
      expect(existsSync(path.join(userData, 'demo-seed.json'))).toBe(false);
    } finally {
      removeUserData(userData);
    }
  });
});
