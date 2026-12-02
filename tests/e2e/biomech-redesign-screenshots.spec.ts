import { writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { REPO_ROOT, expect, test } from './fixtures/launch';
import {
  removeAudioFiles,
  setWindowSize,
  stubDialog,
  switchSkinViaMenu,
  waitForSkin,
  writeAudioFiles,
  type AudioFiles,
} from './fixtures/skin-helpers';
// Opt-in capture of the redesigned Biomechanical skin (screenshots and transport hit areas).
// Run with NECROAMP_CAPTURE_SCREENSHOTS=1 so a normal `pnpm test:e2e` never rewrites committed images.
const CAPTURE = process.env['NECROAMP_CAPTURE_SCREENSHOTS'] === '1';
const OUT_DIR = path.join(REPO_ROOT, 'docs', 'screenshots');
const SIZES = [
  { width: 880, height: 640 },
  { width: 1180, height: 760 },
  { width: 1600, height: 1000 },
] as const;
let files: AudioFiles;
test.beforeAll(() => {
  files = writeAudioFiles();
});
test.afterAll(() => {
  removeAudioFiles(files);
});
async function transportClip(page: Page) {
  const box = await page.evaluate(() => {
    const rects = ['transport-main', 'transport-extra'].map((part) =>
      document.querySelector(`[data-part="${part}"]`)?.getBoundingClientRect(),
    );
    const [a, b] = rects;
    if (a === undefined || b === undefined) throw new Error('transport clusters not found');
    const left = Math.min(a.left, b.left) - 16;
    const top = Math.min(a.top, b.top) - 16;
    const right = Math.max(a.right, b.right) + 16;
    const bottom = Math.max(a.bottom, b.bottom) + 16;
    return { x: Math.max(0, left), y: Math.max(0, top), width: right - left, height: bottom - top };
  });
  return box;
}
test.describe('biomech redesign screenshots (opt-in)', () => {
  test.skip(!CAPTURE, 'Set NECROAMP_CAPTURE_SCREENSHOTS=1 to capture screenshots.');
  test('capture sizes, transport states and hit areas', async ({ app, page }) => {
    await waitForSkin(page, 'foundation');
    await switchSkinViaMenu(page, 'biomechanical-nightmare');
    await waitForSkin(page, 'biomechanical-nightmare');
    await setWindowSize(app, 1180, 760);
    await page.waitForTimeout(900);
    const shot = (name: string) => path.join(OUT_DIR, `biomech-redesign-${name}.png`);
    // Disabled state: no playlist yet, shuffle and repeat are aria-disabled.
    const disabledClip = await transportClip(page);
    await page.screenshot({ path: shot('state-disabled-1180x760'), clip: disabledClip });
    await stubDialog(app, files.tracks);
    await page.getByRole('button', { name: 'Add files', exact: true }).click();
    await expect(page.locator('[data-part="playlist-count"]')).toHaveText('3 tracks');
    // Track 2 has no embedded cover, so the skin's own artwork placeholder is on screen.
    await page.getByRole('button', { name: 'Tape Hiss at Midnight' }).first().click();
    await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
    const measurements: Record<string, unknown> = {};
    for (const size of SIZES) {
      const content = await setWindowSize(app, size.width, size.height);
      await page.waitForTimeout(900);
      await page.screenshot({ path: shot(`${content.width}x${content.height}`) });
      measurements[`${content.width}x${content.height}`] = await page.evaluate(() => {
        const out: Record<string, { width: number; height: number }> = {};
        document
          .querySelectorAll<HTMLElement>(
            '[data-part="transport-main"] button, [data-part="transport-extra"] button',
          )
          .forEach((el) => {
            const r = el.getBoundingClientRect();
            out[el.getAttribute('data-part') ?? el.id] = {
              width: Math.round(r.width * 100) / 100,
              height: Math.round(r.height * 100) / 100,
            };
          });
        return out;
      });
    }
    await setWindowSize(app, 1180, 760);
    await page.waitForTimeout(900);
    const clip = await transportClip(page);
    const part = (id: string) => page.locator(`button[data-part="${id}"]`);
    // Playing (Pause glyph shown), normal.
    await page.mouse.move(2, 2);
    await page.screenshot({ path: shot('state-playing-1180x760'), clip });
    // Hover on Stop.
    await part('transport-stop').hover();
    await page.waitForTimeout(250);
    await page.screenshot({ path: shot('state-hover-stop-1180x760'), clip });
    // Pressed on Next (released away from the button so no activation happens).
    const next = await part('transport-next').boundingBox();
    if (next === null) throw new Error('next button has no box');
    await page.mouse.move(next.x + next.width / 2, next.y + next.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(250);
    await page.screenshot({ path: shot('state-pressed-next-1180x760'), clip });
    await page.mouse.move(2, 2);
    await page.mouse.up();
    // Focus-visible on Previous, reached by keyboard.
    await page.keyboard.press('Shift');
    await part('transport-previous').focus();
    await page.waitForTimeout(250);
    const focusVisible = await part('transport-previous').evaluate((el) =>
      el.matches(':focus-visible'),
    );
    expect(focusVisible).toBe(true);
    await page.screenshot({ path: shot('state-focus-visible-previous-1180x760'), clip });
    await page.locator('body').click({ position: { x: 2, y: 2 } });
    // Paused (Play glyph shown).
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    await page.mouse.move(2, 2);
    await page.waitForTimeout(250);
    await page.screenshot({ path: shot('state-paused-1180x760'), clip });
    // Shuffle on and repeat on.
    await part('playlist-shuffle').click();
    await part('playlist-repeat').click();
    await expect(part('playlist-shuffle')).toHaveAttribute('aria-pressed', 'true');
    await expect(part('playlist-repeat')).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.move(2, 2);
    await page.waitForTimeout(250);
    await page.screenshot({ path: shot('state-shuffle-repeat-checked-1180x760'), clip });
    writeFileSync(
      path.join(OUT_DIR, 'biomech-redesign-transport-measurements.json'),
      `${JSON.stringify(measurements, null, 2)}\n`,
    );
  });
});
