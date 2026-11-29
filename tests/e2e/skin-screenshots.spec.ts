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

// Captures real screenshots of the running production build for the Skin Engine QA report.
// Opt in with NECROAMP_CAPTURE_SCREENSHOTS=1 so a normal `pnpm test:e2e` never rewrites committed images.
// A skin the app rejects (status invalid) is not captured: a Foundation image under another skin's
// name would be fabricated evidence.
const CAPTURE = process.env['NECROAMP_CAPTURE_SCREENSHOTS'] === '1';
const OUT_DIR = path.join(REPO_ROOT, 'docs', 'screenshots', 'skin-engine');
const SIZES = [
  { width: 1100, height: 700 },
  { width: 900, height: 600 },
  { width: 800, height: 600 },
] as const;

let files: AudioFiles;
test.beforeAll(() => {
  files = writeAudioFiles();
});
test.afterAll(() => {
  removeAudioFiles(files);
});

test.describe('skin screenshots (opt-in)', () => {
  test.skip(!CAPTURE, 'Set NECROAMP_CAPTURE_SCREENSHOTS=1 to capture screenshots.');

  for (const id of SKIN_IDS) {
    test(`${id}: capture at representative sizes`, async ({ app, page }) => {
      await waitForSkin(page, 'foundation');
      await stubDialog(app, files.tracks);
      await page.getByRole('button', { name: 'Add files', exact: true }).click();
      await expect(page.locator('[data-part="playlist-count"]')).toHaveText('3 tracks');
      await page.getByRole('button', { name: 'Play', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
      if (id !== 'foundation') await switchSkinViaMenu(page, id);
      for (const size of SIZES) {
        const content = await setWindowSize(app, size.width, size.height);
        // Let layout, the skin fade and the visualizer settle. Pixel content is never asserted.
        await page.waitForTimeout(900);
        const target = path.join(OUT_DIR, `${id}-${content.width}x${content.height}.png`);
        await page.screenshot({ path: target });
      }
    });
  }
});
