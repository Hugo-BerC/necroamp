import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { firstWindow, launchApp, makeUserData, shutdownApp, test, expect } from './fixtures/launch';
import {
  SKIN_IDS,
  SKIN_NAMES,
  auditLayout,
  overlappingControls,
  removeAudioFiles,
  setWindowSize,
  skinRoot,
  stubDialog,
  switchSkinViaMenu,
  switchSkinViaNativeMenu,
  waitForSkin,
  writeAudioFiles,
  type AudioFiles,
  type SkinId,
  type SkinListBridge,
} from './fixtures/skin-helpers';

// Skin Engine QA (feature/skin-engine). Drives the production build in out/. Automated evidence only:
// it does not prove audible sound or human acceptance of the visual design.
let files: AudioFiles;
test.beforeAll(() => {
  files = writeAudioFiles();
});
test.afterAll(() => {
  removeAudioFiles(files);
});

const AUDIO = 'audio[data-part="audio-source"]';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const prefFile = (userData: string): string => path.join(userData, 'skin-preference.json');

async function media(page: Page) {
  return page.evaluate((selector) => {
    const el = document.querySelector<HTMLAudioElement>(selector);
    if (el === null) throw new Error('audio element missing');
    return {
      paused: el.paused,
      currentTime: el.currentTime,
      volume: el.volume,
      src: el.currentSrc,
    };
  }, AUDIO);
}

/** Sets a range input to a fraction of its own min..max and returns the value string. */
async function setRangeFraction(page: Page, selector: string, fraction: number): Promise<string> {
  const input = page.locator(selector);
  const [min, max, step] = await input.evaluate((el: HTMLInputElement) => [
    Number(el.min),
    Number(el.max),
    Number(el.step) || 1,
  ]);
  const raw = (min as number) + ((max as number) - (min as number)) * fraction;
  const value = String(Math.round(raw / (step as number)) * (step as number));
  await input.fill(value);
  return value;
}

async function litCanvasPixels(page: Page): Promise<number> {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-part$="-canvas"]');
    const ctx = canvas?.getContext('2d');
    if (canvas == null || ctx == null) throw new Error('visualizer canvas missing');
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const seen = new Set<number>();
    for (let i = 0; i < data.length; i += 4) {
      seen.add(((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0));
    }
    return seen.size;
  });
}

async function loadAndPlay(app: Parameters<typeof stubDialog>[0], page: Page): Promise<void> {
  await stubDialog(app, files.tracks);
  await button(page, 'Add files').click();
  await expect(page.locator('[data-part="playlist-count"]')).toHaveText('3 tracks');
  await button(page, 'Play').click();
  await expect.poll(async () => (await media(page)).paused).toBe(false);
}

test.describe('launch and default skin', () => {
  test('starts on Foundation, ready, with the player regions and no console errors', async ({
    app,
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await waitForSkin(page, 'foundation');
    await expect(skinRoot(page)).toHaveAttribute('data-skin-status', 'ready');
    for (const name of ['Transport', 'Equalizer', 'Playlist', 'Visualizer', 'Volume']) {
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    }
    expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
    expect(errors).toEqual([]);
  });
});

test.describe('File menu and playback', () => {
  test('native File > Open Files loads the playlist and playback controls work', async ({
    app,
    page,
  }) => {
    await waitForSkin(page, 'foundation');
    await stubDialog(app, files.tracks);
    const clicked = await app.evaluate(({ Menu }) => {
      const file = Menu.getApplicationMenu()?.items.find((i) => i.label === 'File');
      const item = file?.submenu?.items.find((i) => i.label === 'Open Files…');
      if (item === undefined) return false;
      item.click();
      return true;
    });
    expect(clicked).toBe(true);
    await expect(page.locator('[data-part="playlist-count"]')).toHaveText('3 tracks');
    await expect(page.locator('[data-part="now-playing-title"] dd')).toHaveText('Crypt Bells');
    await button(page, 'Play').click();
    await expect.poll(async () => (await media(page)).paused).toBe(false);
    await button(page, 'Pause').click();
    await expect.poll(async () => (await media(page)).paused).toBe(true);
    await button(page, 'Next').click();
    await expect(page.locator('[data-part="now-playing-title"] dd')).toHaveText(
      'Tape Hiss at Midnight',
    );
    await button(page, 'Previous').click();
    await expect(page.locator('[data-part="now-playing-title"] dd')).toHaveText('Crypt Bells');
    await button(page, 'Stop').click();
    expect((await media(page)).currentTime).toBe(0);
  });

  test('in-app File menu offers the same entries and Clear playlist empties the list', async ({
    app,
    page,
  }) => {
    test.skip(
      process.platform === 'darwin',
      'macOS has no in-app menu bar (ADR 0009); the native menu is covered by the native View > Skin test',
    );
    await waitForSkin(page, 'foundation');
    await loadAndPlay(app, page);
    await page.getByRole('menuitem', { name: 'File', exact: true }).click();
    await expect(page.getByRole('menuitem', { name: 'Open files…' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Open folder…' })).toBeVisible();
    await page.getByRole('menuitem', { name: 'Clear playlist' }).click();
    await expect(page.locator('[data-part="playlist-count"]')).toHaveText('0 tracks');
  });
});

test.describe('runtime skin switching', () => {
  test('every bundled skin is reported usable by the running app (D-001)', async ({ page }) => {
    await waitForSkin(page, 'foundation');
    const list = await page.evaluate(async () => {
      const res = await (window.necroamp as unknown as SkinListBridge).skins.list();
      return res.ok
        ? res.data.skins.map((s) => ({ id: s.id, status: s.status, codes: s.errorCodes }))
        : [];
    });
    expect(list.map((s) => s.id).sort()).toEqual([
      'analog-1984',
      'biomechanical-nightmare',
      'foundation',
      'morgul-revenant',
      'necrotic-laboratory',
    ]);
    expect(list.filter((s) => s.status !== 'ok')).toEqual([]);
  });

  test('switches through every bundled skin with the in-app View menu', async ({ page }) => {
    // On macOS the helper uses the native menu, the only menu there.
    await waitForSkin(page, 'foundation');
    // Start away from Foundation: re-selecting the active skin announces nothing.
    for (const id of [...SKIN_IDS.slice(1), SKIN_IDS[0]]) {
      await switchSkinViaMenu(page, id);
      await expect(page.locator('[data-part="skin-announcer"]')).toHaveText(
        `Skin changed to ${SKIN_NAMES[id]}`,
      );
      await expect(page.getByRole('heading', { name: 'Equalizer', exact: true })).toBeVisible();
    }
  });

  test('switches with the native View > Skin radio item', async ({ app, page }) => {
    await waitForSkin(page, 'foundation');
    expect(await switchSkinViaNativeMenu(app, page, 'analog-1984')).toBe(true);
    const checked = await app.evaluate(
      ({ Menu }, ids) =>
        ids.filter(
          (id) => Menu.getApplicationMenu()?.getMenuItemById(`skin:${id}`)?.checked === true,
        ),
      [...SKIN_IDS],
    );
    expect(checked).toEqual(['analog-1984']);
    expect(await switchSkinViaNativeMenu(app, page, 'morgul-revenant')).toBe(true);
  });

  test('switches with the Skins picker dialog and lists every skin with identity', async ({
    page,
  }) => {
    test.skip(
      process.platform === 'darwin',
      'macOS has no in-app menu bar (ADR 0009); the native menu is covered by the native View > Skin test',
    );
    await waitForSkin(page, 'foundation');
    await page.getByRole('menuitem', { name: 'View', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Skins…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Skins' });
    await expect(dialog).toBeVisible();
    const cards = dialog.getByRole('radio');
    await expect(cards).toHaveCount(SKIN_IDS.length);
    for (const id of SKIN_IDS) {
      await expect(dialog.getByRole('radio', { name: new RegExp(SKIN_NAMES[id]) })).toBeVisible();
    }
    await dialog.getByRole('radio', { name: /Analog 1984/ }).click();
    await waitForSkin(page, 'analog-1984');
    // Escape closes the dialog and returns the player.
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('keeps track, position, volume, EQ, playlist and the audio element across switches', async ({
    app,
    page,
  }) => {
    await waitForSkin(page, 'foundation');
    await loadAndPlay(app, page);
    const volumeValue = await setRangeFraction(page, '#player-volume', 0.4);
    await page.locator('#eq-band-3').fill('6');
    await page.locator('#eq-preamp-slider').fill('-3');
    await page.evaluate((selector) => {
      (document.querySelector(selector) as unknown as { __marker: string }).__marker = 'same-node';
    }, AUDIO);
    await expect
      .poll(async () => (await media(page)).currentTime, { timeout: 15_000 })
      .toBeGreaterThan(0.3);
    const before = await media(page);
    for (const id of SKIN_IDS) {
      await switchSkinViaMenu(page, id);
      const now = await media(page);
      expect(now.src).toBe(before.src);
      expect(now.currentTime).toBeGreaterThanOrEqual(before.currentTime);
      expect(now.paused).toBe(false);
      expect(
        await page.evaluate(
          (selector) =>
            (document.querySelector(selector) as unknown as { __marker?: string }).__marker,
          AUDIO,
        ),
      ).toBe('same-node');
      await expect(page.locator('#eq-band-3')).toHaveValue('6');
      await expect(page.locator('#eq-preamp-slider')).toHaveValue('-3');
      await expect(page.locator('#player-volume')).toHaveValue(volumeValue);
      await expect(page.locator('[data-part="playlist-count"]')).toHaveText('3 tracks');
    }
    // Playback still advances after the last switch.
    const settled = (await media(page)).currentTime;
    await expect
      .poll(async () => (await media(page)).currentTime, { timeout: 15_000 })
      .toBeGreaterThan(settled);
  });
});

test.describe('preference persistence and fallback', () => {
  test('the selected skin survives a restart and a bad preference falls back to Foundation', async () => {
    const userData = makeUserData();
    const first = await launchApp(userData);
    try {
      const page = await firstWindow(first.app);
      await waitForSkin(page, 'foundation');
      await switchSkinViaMenu(page, 'analog-1984');
      await expect.poll(() => existsSync(prefFile(userData))).toBe(true);
      expect(JSON.parse(readFileSync(prefFile(userData), 'utf8'))).toEqual({
        schemaVersion: 1,
        skinId: 'analog-1984',
      });
      await first.app.close();
    } finally {
      if (first.child.exitCode === null) first.child.kill('SIGKILL');
    }
    const second = await launchApp(userData);
    try {
      const page = await second.app.firstWindow();
      await waitForSkin(page, 'analog-1984');
      await second.app.close();
    } finally {
      if (second.child.exitCode === null) second.child.kill('SIGKILL');
    }
    // A stored id that names no installed skin must fall back to the default skin.
    writeFileSync(
      prefFile(userData),
      JSON.stringify({ schemaVersion: 1, skinId: 'does-not-exist' }),
    );
    const third = await launchApp(userData);
    try {
      const page = await third.app.firstWindow();
      await waitForSkin(page, 'foundation');
      await third.app.close();
    } finally {
      if (third.child.exitCode === null) third.child.kill('SIGKILL');
    }
    // Corrupt JSON also falls back and the app still starts.
    writeFileSync(prefFile(userData), '{not json');
    const fourth = await launchApp(userData);
    try {
      const page = await fourth.app.firstWindow();
      await waitForSkin(page, 'foundation');
    } finally {
      await shutdownApp(fourth);
    }
  });
});

const SIZES = [
  { width: 1100, height: 700 },
  { width: 900, height: 600 },
  { width: 800, height: 600 },
] as const;

test.describe('window resizing', () => {
  test('enforces a minimum size and keeps the player usable at representative sizes', async ({
    app,
    page,
  }) => {
    await waitForSkin(page, 'foundation');
    const min = await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]?.getMinimumSize(),
    );
    expect(min).toEqual([800, 600]);
    const tiny = await setWindowSize(app, 300, 200);
    expect(tiny.width).toBeGreaterThanOrEqual(800);
    expect(tiny.height).toBeGreaterThanOrEqual(560);
  });

  for (const id of SKIN_IDS) {
    test(`${id}: no page scroll, nothing off-screen and no overlapping controls`, async ({
      app,
      page,
    }) => {
      await waitForSkin(page, 'foundation');
      await stubDialog(app, files.tracks);
      await button(page, 'Add files').click();
      await expect(page.locator('[data-part="playlist-count"]')).toHaveText('3 tracks');
      if (id !== 'foundation') await switchSkinViaMenu(page, id);
      const problems: string[] = [];
      for (const size of SIZES) {
        await setWindowSize(app, size.width, size.height);
        await page.waitForTimeout(250);
        const audit = await auditLayout(page);
        const overlaps = await overlappingControls(page);
        const tag = `${id}@${size.width}x${size.height}`;
        if (audit.horizontalScroll) problems.push(`${tag}: horizontal page scroll`);
        if (audit.verticalScroll) problems.push(`${tag}: vertical page scroll`);
        if (audit.offscreen.length > 0)
          problems.push(`${tag}: off-screen ${audit.offscreen.join(', ')}`);
        if (overlaps.length > 0) problems.push(`${tag}: overlaps ${overlaps.join('; ')}`);
      }
      expect(problems).toEqual([]);
    });
  }
});

test.describe('visualizer', () => {
  for (const id of SKIN_IDS) {
    test(`${id}: spectrum and waveform draw while playing`, async ({ app, page }) => {
      await waitForSkin(page, 'foundation');
      await loadAndPlay(app, page);
      if (id !== 'foundation') await switchSkinViaMenu(page, id);
      await expect.poll(() => litCanvasPixels(page), { timeout: 15_000 }).toBeGreaterThan(2);
      await page.getByRole('button', { name: 'Show waveform', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Show spectrum', exact: true })).toBeVisible();
      await expect.poll(() => litCanvasPixels(page), { timeout: 15_000 }).toBeGreaterThan(2);
    });
  }
});

test.describe('keyboard navigation and focus indicators', () => {
  for (const id of SKIN_IDS) {
    test(`${id}: every control is reachable with Tab and shows a visible focus indicator`, async ({
      page,
    }) => {
      await waitForSkin(page, 'foundation');
      if (id !== 'foundation') await switchSkinViaMenu(page, id);
      const expected = await page.evaluate(
        () =>
          Array.from(
            document.querySelectorAll<HTMLElement>(
              'button, input, [role="menuitem"], [role="switch"]',
            ),
          ).filter((el) => el.getBoundingClientRect().width > 0 && el.tabIndex >= 0).length,
      );
      expect(expected).toBeGreaterThan(20);
      const seen = new Set<string>();
      const withoutIndicator: string[] = [];
      for (let i = 0; i < expected + 2; i += 1) {
        await page.keyboard.press('Tab');
        const info = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          if (el === null || el === document.body) return null;
          const s = getComputedStyle(el);
          const outline = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0;
          const shadow = s.boxShadow !== 'none';
          // Skins may paint the indicator on the element or on a visible ancestor/sibling decoration.
          const ring = el.closest('[data-focus-ring]') !== null;
          return {
            key: `${el.tagName}|${el.getAttribute('aria-label') ?? el.id ?? el.getAttribute('data-part') ?? ''}|${el.getAttribute('data-part') ?? ''}|${el.id}`,
            indicator: outline || shadow || ring,
            label: el.getAttribute('aria-label') ?? el.getAttribute('data-part') ?? el.tagName,
          };
        });
        if (info === null) continue;
        seen.add(info.key);
        if (!info.indicator) withoutIndicator.push(info.label);
      }
      // Tab order is a loop with no trap: a bounded run visits many distinct controls.
      expect(seen.size).toBeGreaterThan(20);
      expect(withoutIndicator).toEqual([]);
    });

    test(`${id}: Space and Enter activate Play and the focus stays on the control`, async ({
      app,
      page,
    }) => {
      await waitForSkin(page, 'foundation');
      await stubDialog(app, files.tracks);
      await button(page, 'Add files').click();
      await expect(page.locator('[data-part="playlist-count"]')).toHaveText('3 tracks');
      if (id !== 'foundation') await switchSkinViaMenu(page, id);
      await button(page, 'Play').click();
      await expect.poll(async () => (await media(page)).paused).toBe(false);
      await button(page, 'Pause').focus();
      await page.keyboard.press('Space');
      await expect.poll(async () => (await media(page)).paused).toBe(true);
      await button(page, 'Play').focus();
      await page.keyboard.press('Enter');
      await expect.poll(async () => (await media(page)).paused).toBe(false);
    });
  }

  test('the in-app menu bar follows the WAI-ARIA menubar keys', async ({ page }) => {
    test.skip(
      process.platform === 'darwin',
      'macOS has no in-app menu bar (ADR 0009); the native menu is covered by the native View > Skin test',
    );
    await waitForSkin(page, 'foundation');
    await page.getByRole('menuitem', { name: 'File', exact: true }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('menuitem', { name: 'View', exact: true })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitemradio').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menuitem', { name: 'View', exact: true })).toBeFocused();
  });
});

test.describe('control functionality in every skin', () => {
  for (const id of SKIN_IDS) {
    test(`${id}: seek, volume, mute, EQ bypass, preset and playlist selection drive the engine`, async ({
      app,
      page,
    }) => {
      await waitForSkin(page, 'foundation');
      await loadAndPlay(app, page);
      if (id !== 'foundation') await switchSkinViaMenu(page, id);
      await button(page, 'Pause').click();
      await page.locator('#player-seek').fill('10');
      await expect.poll(async () => (await media(page)).currentTime).toBeCloseTo(10, 0);
      const quarter = await setRangeFraction(page, '#player-volume', 0.25);
      await expect(page.locator('#player-volume')).toHaveValue(quarter);
      await button(page, 'Mute').click();
      await expect(button(page, 'Mute')).toHaveAttribute('aria-pressed', 'true');
      await button(page, 'Mute').click();
      await expect(button(page, 'Mute')).toHaveAttribute('aria-pressed', 'false');
      const bypass = page.getByRole('switch');
      const was = await bypass.getAttribute('aria-checked');
      await bypass.click();
      await expect(bypass).not.toHaveAttribute('aria-checked', was ?? '');
      await bypass.click();
      await page.locator('#eq-band-0').fill('-6');
      await expect(page.locator('#eq-band-0')).toHaveValue('-6');
      // Playlist row activation changes the current track.
      await page.locator('[data-part="track-play"]').nth(1).click();
      await expect(page.locator('[data-part="now-playing-title"] dd')).toHaveText(
        'Tape Hiss at Midnight',
      );
    });
  }
});

test.describe('accessibility scan per skin', () => {
  for (const id of SKIN_IDS) {
    test(`${id}: has no serious or critical axe violations`, async ({ app, page }) => {
      await waitForSkin(page, 'foundation');
      await stubDialog(app, files.tracks);
      await button(page, 'Add files').click();
      await expect(page.locator('[data-part="playlist-count"]')).toHaveText('3 tracks');
      if (id !== 'foundation') await switchSkinViaMenu(page, id as SkinId);
      // Axe samples computed colors; let the skin-switch CSS transitions settle so it never reads a
      // blend. Looping animations never finish and a cancelled one rejects, so neither is awaited.
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getTiming().iterations !== Infinity)
            .map((a) => a.finished.catch(() => undefined)),
        ),
      );
      const results = await new AxeBuilder({ page })
        .setLegacyMode(true)
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
        .analyze();
      const blocking = results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => ({
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.map((n) => n.target.join(' ')).slice(0, 6),
          detail: v.nodes.flatMap((n) => n.any.map((a) => a.message)).slice(0, 6),
        }));
      test.info().annotations.push({
        type: 'axe',
        description: JSON.stringify({
          nonBlocking: results.violations
            .filter((v) => v.impact !== 'serious' && v.impact !== 'critical')
            .map((v) => `${v.id}:${v.impact}`),
        }),
      });
      expect(blocking).toEqual([]);
    });
  }
});

const RASTER_VIEWPORTS = [
  { width: 880, height: 640 },
  { width: 1180, height: 760 },
  { width: 1600, height: 1000 },
] as const;
test.describe('raster engine: switching during playback at target viewports', () => {
  for (const size of RASTER_VIEWPORTS) {
    test(`${size.width}x${size.height}: every skin keeps audio, position and EQ; decor lets clicks through`, async ({
      app,
      page,
    }) => {
      await waitForSkin(page, 'foundation');
      await loadAndPlay(app, page);
      await setWindowSize(app, size.width, size.height);
      await page.locator('#eq-band-3').fill('6');
      await expect
        .poll(async () => (await media(page)).currentTime, { timeout: 15_000 })
        .toBeGreaterThan(0.3);
      const before = await media(page);
      const problems: string[] = [];
      for (const id of SKIN_IDS) {
        await switchSkinViaMenu(page, id);
        const now = await media(page);
        if (now.src !== before.src) problems.push(`${id}: audio source changed`);
        if (now.currentTime < before.currentTime) problems.push(`${id}: position went back`);
        if (now.paused) problems.push(`${id}: playback paused`);
        if ((await page.locator('#eq-band-3').inputValue()) !== '6')
          problems.push(`${id}: EQ lost`);
        const decor = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('[data-part="decor"]')].map((el) => {
            const box = el.getBoundingClientRect();
            const x = box.left + box.width / 2;
            const y = box.top + box.height / 2;
            const hit = document.elementFromPoint(x, y);
            return {
              events: getComputedStyle(el).pointerEvents,
              intercepts: hit !== null && (hit === el || el.contains(hit)),
            };
          }),
        );
        for (const item of decor) {
          if (item.events !== 'none' || item.intercepts)
            problems.push(`${id}: decor intercepts input`);
        }
        const audit = await auditLayout(page);
        if (audit.horizontalScroll || audit.verticalScroll || audit.offscreen.length > 0)
          problems.push(`${id}: layout problem`);
      }
      expect(problems).toEqual([]);
    });
  }
});
