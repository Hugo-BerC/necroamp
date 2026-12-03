import path from 'node:path';
import { REPO_ROOT, expect, test } from './fixtures/launch';
import {
  SKIN_IDS,
  removeAudioFiles,
  setWindowSize,
  stubDialog,
  switchSkinViaMenu,
  waitForSkin,
  writeAudioFiles,
  type AudioFiles,
} from './fixtures/skin-helpers';
// Opt-in capture for the final visual polish review: every skin at the three review window sizes,
// with the fixture playlist loaded and the second track playing. Output names are
// <skin-id>-<WIDTHxHEIGHT>.png in docs/design/final-visual-polish/<NECROAMP_CAPTURE_PHASE>/ (default "before").
// Run: pnpm build, then NECROAMP_CAPTURE_SCREENSHOTS=1 NECROAMP_CAPTURE_PHASE=after pnpm exec playwright test tests/e2e/final-visual-polish-capture.spec.ts
const CAPTURE = process.env['NECROAMP_CAPTURE_SCREENSHOTS'] === '1';
const PHASE = process.env['NECROAMP_CAPTURE_PHASE'] ?? 'before';
if (!/^[a-z-]+$/.test(PHASE))
  throw new Error('NECROAMP_CAPTURE_PHASE must be lowercase letters and dashes');
const OUT_DIR = path.join(REPO_ROOT, 'docs', 'design', 'final-visual-polish', PHASE);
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
test.describe('final visual polish capture (opt-in)', () => {
  test.skip(!CAPTURE, 'Set NECROAMP_CAPTURE_SCREENSHOTS=1 to capture screenshots.');
  for (const id of SKIN_IDS) {
    test(`${id}: capture at review sizes`, async ({ app, page }) => {
      await waitForSkin(page, 'foundation');
      await stubDialog(app, files.tracks);
      await page.getByRole('button', { name: 'Add files', exact: true }).click();
      await expect(page.locator('[data-part="playlist-count"]')).toHaveText('3 tracks');
      // Track 1 carries embedded artwork in the fixture set; play it so artwork and the visualizer are live.
      await page.getByRole('button', { name: 'Play', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
      if (id !== 'foundation') {
        await switchSkinViaMenu(page, id);
        await waitForSkin(page, id);
      }
      for (const size of SIZES) {
        const content = await setWindowSize(app, size.width, size.height);
        await page.mouse.move(2, 2);
        // Let layout, the skin fade and the visualizer settle. Pixel content is never asserted.
        await page.waitForTimeout(1200);
        await page.screenshot({
          path: path.join(OUT_DIR, `${id}-${content.width}x${content.height}.png`),
        });
      }
    });
  }
});
