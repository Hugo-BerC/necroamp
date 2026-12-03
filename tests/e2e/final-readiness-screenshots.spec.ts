import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { REPO_ROOT, expect, firstWindow, launchApp, shutdownApp, test } from './fixtures/launch';
import {
  SKIN_IDS,
  setWindowSize,
  switchSkinViaMenu,
  waitForSkin,
  type SkinId,
} from './fixtures/skin-helpers';
// Opt-in capture of the README screenshots from the REAL running app: fresh user data so the bundled
// demo playlist seeds, real playback of a demo track, one window size for every skin.
// NecroGit shots use the live public repository Hugo-BerC/necroamp anonymously (no token). They are
// skipped in CI and when GitHub cannot be reached.
// Run: pnpm build, then NECROAMP_CAPTURE_SCREENSHOTS=1 pnpm exec playwright test tests/e2e/final-readiness-screenshots.spec.ts
const CAPTURE = process.env['NECROAMP_CAPTURE_SCREENSHOTS'] === '1';
const OUT_DIR = path.join(REPO_ROOT, 'docs', 'screenshots', 'readme');
const SIZE = { width: 1180, height: 760 } as const;
const ITEM = 'li[data-part="playlist-item"]';
const SEED_ENV = { NECROAMP_E2E_SEED_DEMO: '1' };
const REPO_NAME = 'Hugo-BerC/necroamp';
test.skip(process.platform === 'darwin', 'macOS has no in-app menu bar; see ADR 0009');
test.setTimeout(120_000);
async function canReachGithub(): Promise<boolean> {
  try {
    const res = await fetch('https://api.github.com/repos/Hugo-BerC/necroamp', {
      signal: AbortSignal.timeout(8_000),
      headers: { 'user-agent': 'necroamp-screenshot-capture' },
    });
    return res.ok;
  } catch {
    return false;
  }
}
/** True while the visualizer canvas keeps changing between two captures (a silent analyser stays constant). */
async function visualizerIsLive(page: Page): Promise<boolean> {
  const canvas = page.locator('canvas').first();
  const first = await canvas.screenshot();
  for (let i = 0; i < 6; i += 1) {
    await page.waitForTimeout(250);
    if (!first.equals(await canvas.screenshot())) return true;
  }
  return false;
}
test.describe('final readiness screenshots (opt-in)', () => {
  test.skip(!CAPTURE, 'Set NECROAMP_CAPTURE_SCREENSHOTS=1 to capture screenshots.');
  test.beforeAll(() => {
    mkdirSync(OUT_DIR, { recursive: true });
  });
  for (const id of SKIN_IDS) {
    test(`${id}: demo playlist during real playback`, async () => {
      const launched = await launchApp(undefined, SEED_ENV);
      try {
        const { app } = launched;
        const page = await firstWindow(app);
        await waitForSkin(page, 'foundation');
        await expect(page.locator(ITEM)).toHaveCount(12);
        if (id !== 'foundation') await switchSkinViaMenu(page, id as SkinId);
        await page.getByRole('button', { name: 'Play', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
        await expect
          .poll(() =>
            page.evaluate(
              () =>
                document.querySelector<HTMLAudioElement>('audio[data-part="audio-source"]')
                  ?.currentTime ?? 0,
            ),
          )
          .toBeGreaterThan(2);
        await setWindowSize(app, SIZE.width, SIZE.height);
        await page.mouse.move(2, 2);
        await page.waitForTimeout(1200);
        expect(await visualizerIsLive(page)).toBe(true);
        await page.screenshot({ path: path.join(OUT_DIR, `${id}.png`) });
      } finally {
        await shutdownApp(launched);
      }
    });
  }
  test('NecroGit: live public repository, anonymous', async () => {
    test.skip(process.env['CI'] !== undefined, 'Live GitHub captures never run in CI.');
    const online = await canReachGithub();
    test.skip(!online, 'GitHub is not reachable; NecroGit live screenshots were not captured.');
    const launched = await launchApp(undefined, SEED_ENV);
    try {
      const { app } = launched;
      const page = await firstWindow(app);
      await waitForSkin(page, 'foundation');
      await setWindowSize(app, SIZE.width, SIZE.height);
      await page.locator('[data-part="necrogit-toggle"]').click();
      await expect(page.locator('[data-part="necrogit"]')).toBeVisible();
      const shot = (name: string) =>
        page.screenshot({ path: path.join(OUT_DIR, `necrogit-${name}.png`) });
      // Public search. Results come from GitHub and are limited to public repositories.
      await page.getByLabel('Search public repositories').fill('necroamp user:Hugo-BerC');
      await page.getByRole('button', { name: 'Search', exact: true }).click();
      const result = page.getByRole('button', { name: /Hugo-BerC\/necroamp/ }).first();
      await expect(result).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(600);
      await shot('search');
      // Open the repository: tree and README.
      await result.click();
      await expect(page.locator('[data-part="necrogit-repo"]')).toBeVisible();
      await expect(page.getByText('package.json').first()).toBeVisible({ timeout: 20_000 });
      // At this window size the tree, viewer (README) and Actions runs share one screen.
      await expect(page.locator('[data-part="necrogit-run"]').first()).toBeVisible({
        timeout: 20_000,
      });
      await shot('repository');
      // A source file in the viewer, with the Actions runs still listed.
      await page.getByText('package.json', { exact: true }).first().click();
      await expect(page.getByText('"name": "necroamp"').first()).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(1500);
      await shot('source');
      expect(REPO_NAME).toContain('necroamp');
    } finally {
      await shutdownApp(launched);
    }
  });
  test('NecroGit: sign-in entry point (placeholder client ID, never clicked)', async () => {
    test.skip(process.env['CI'] !== undefined, 'Capture only on a developer machine.');
    test.skip(
      process.env['NECROAMP_SCREENSHOT_SIGNIN'] !== '1',
      'Needs a build made with a placeholder NECROAMP_GITHUB_CLIENT_ID; see docs/screenshots/README.md.',
    );
    const launched = await launchApp(undefined, SEED_ENV);
    try {
      const { app } = launched;
      const page = await firstWindow(app);
      await waitForSkin(page, 'foundation');
      await setWindowSize(app, SIZE.width, SIZE.height);
      await page.locator('[data-part="necrogit-toggle"]').click();
      await expect(page.getByRole('button', { name: 'Sign in with GitHub' })).toBeVisible();
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(OUT_DIR, 'necrogit-sign-in.png') });
    } finally {
      await shutdownApp(launched);
    }
  });
});
