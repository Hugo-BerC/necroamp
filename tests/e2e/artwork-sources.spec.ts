import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from './fixtures/launch';
import { stubDialog, switchSkinViaMenu, waitForSkin, type SkinId } from './fixtures/skin-helpers';
import { makeArtworkPng, makeTaggedMp3 } from '../fixtures/audio/generate-tagged';

// Album artwork must show in the art skins whether it is embedded in the file or only stored as a
// cover image next to it (docs/design/necrotic-artwork/artwork-findings.md).
const SKINS: readonly SkinId[] = [
  'foundation',
  'morgul-revenant',
  'biomechanical-nightmare',
  'necrotic-laboratory',
];

let dir: string;
let embedded: string;
let folderOnly: string;

test.beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'necroamp-e2e-artwork-'));
  embedded = path.join(dir, 'embedded.mp3');
  writeFileSync(
    embedded,
    makeTaggedMp3({ title: 'Embedded', artist: 'A', album: 'B', picture: makeArtworkPng() }, 1500),
  );
  const album = path.join(dir, 'album');
  mkdirSync(album);
  folderOnly = path.join(album, 'folder-only.mp3');
  writeFileSync(folderOnly, makeTaggedMp3({ title: 'Folder only', artist: 'A', album: 'B' }, 1500));
  writeFileSync(path.join(album, 'Cover.PNG'), makeArtworkPng());
});
test.afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

for (const [kind, getFile] of [
  ['embedded cover', () => embedded],
  ['cover image next to the file', () => folderOnly],
] as const) {
  for (const id of SKINS) {
    test(`${id}: shows the ${kind}`, async ({ app, page }) => {
      await waitForSkin(page, 'foundation');
      await stubDialog(app, [getFile()]);
      await page.getByRole('button', { name: 'Add files', exact: true }).click();
      await expect(page.locator('[data-part="playlist-count"]')).toHaveText('1 track');
      await page.getByRole('button', { name: 'Play', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
      if (id !== 'foundation') await switchSkinViaMenu(page, id);
      const image = page.locator('[data-part="now-playing-artwork"] img');
      await expect(image).toBeVisible();
      await expect(image).toHaveAttribute('src', /^media:\/\/art\//);
      await expect
        .poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);
    });
  }
}
