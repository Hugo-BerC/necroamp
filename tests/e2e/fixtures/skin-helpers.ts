import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { appOfPage, test } from './launch';
import { makeWav } from '../../fixtures/audio/generate-audio';
import { makeArtworkPng, makeTaggedMp3, makeTaggedWav } from '../../fixtures/audio/generate-tagged';

// Skin Engine QA helpers. Files are synthetic and generated at run time. No network, no real dialog.
export const SKIN_IDS = [
  'foundation',
  'morgul-revenant',
  'analog-1984',
  'biomechanical-nightmare',
  'necrotic-laboratory',
] as const;
export type SkinId = (typeof SKIN_IDS)[number];
export const SKIN_NAMES: Readonly<Record<SkinId, string>> = {
  foundation: 'Foundation',
  'morgul-revenant': 'Morgul Revenant',
  'analog-1984': 'Analog 1984',
  'biomechanical-nightmare': 'Biomechanical Nightmare',
  'necrotic-laboratory': 'Necrotic Laboratory',
};

export interface AudioFiles {
  readonly dir: string;
  readonly long: string;
  readonly tracks: readonly string[];
}

/** Writes a long WAV (for continuity) and three tagged tracks (for a populated playlist). */
export function writeAudioFiles(): AudioFiles {
  const dir = mkdtempSync(path.join(tmpdir(), 'necroamp-e2e-skin-'));
  const put = (name: string, bytes: Uint8Array): string => {
    const full = path.join(dir, name);
    writeFileSync(full, bytes);
    return full;
  };
  const long = put('long-tone.wav', makeWav(60));
  const tracks = [
    put(
      'crypt-bells.mp3',
      makeTaggedMp3(
        {
          title: 'Crypt Bells',
          artist: 'The Hollow Choir',
          album: 'Ossuary Sessions',
          picture: makeArtworkPng(),
        },
        1500,
      ),
    ),
    put(
      'tape-hiss.wav',
      makeTaggedWav(
        { title: 'Tape Hiss at Midnight', artist: 'Analog Ghost', album: 'Side B' },
        20,
      ),
    ),
    put('long-tone.wav', makeWav(60)),
  ];
  return { dir, long, tracks };
}

export function removeAudioFiles(files: AudioFiles): void {
  rmSync(files.dir, { recursive: true, force: true });
}

/** Replaces the native open dialog in main for this launch. */
export async function stubDialog(
  app: ElectronApplication,
  filePaths: readonly string[],
): Promise<void> {
  await app.evaluate(({ dialog }, selected) => {
    (dialog as unknown as { showOpenDialog: unknown }).showOpenDialog = () =>
      Promise.resolve({ canceled: false, filePaths: selected });
  }, filePaths as string[]);
}

/** Minimal typed view of the skins bridge (the shared NecroampApi type does not declare it for tests). */
export interface SkinListBridge {
  readonly skins: {
    list(): Promise<
      | {
          readonly ok: true;
          readonly data: {
            readonly skins: readonly {
              readonly id: string;
              readonly status: string;
              readonly errorCodes: readonly string[];
            }[];
          };
        }
      | { readonly ok: false }
    >;
  };
}

export const skinRoot = (page: Page) => page.locator('[data-part="skin-root"]');

export async function waitForSkin(page: Page, id: SkinId): Promise<void> {
  await page.waitForSelector(`[data-part="skin-root"][data-skin="${id}"]`);
  await page.waitForFunction(
    () =>
      document.querySelector('[data-part="skin-root"]')?.getAttribute('data-skin-status') ===
      'ready',
  );
}

/**
 * Reads the skin list the app itself reports. A bundled skin the running app rejects is a product
 * defect (see docs/testing/skin-engine-qa-report.md), so the test is marked as an expected failure
 * and stops at once instead of waiting for a disabled menu item.
 */
export async function requireUsableSkin(page: Page, id: SkinId): Promise<void> {
  const state = await page.evaluate(async (skinId) => {
    const res = await (window.necroamp as unknown as SkinListBridge).skins.list();
    if (!res.ok) return 'list failed';
    const rec = res.data.skins.find((s) => s.id === skinId);
    return rec === undefined
      ? 'missing'
      : rec.status === 'ok'
        ? 'ok'
        : `${rec.status}:${rec.errorCodes.join(',')}`;
  }, id);
  if (state !== 'ok') {
    const message = `Skin ${id} is not usable in the running app (${state})`;
    test.fail(true, message);
    throw new Error(message);
  }
}

/**
 * Switches skin through the in-app View menu (the frameless window menu bar). macOS has no in-app
 * menu bar (ADR 0009: native menu bar and traffic lights), so there the same View > Skin command is
 * invoked through the native application menu.
 */
export async function switchSkinViaMenu(page: Page, id: SkinId): Promise<void> {
  if (process.platform === 'darwin') {
    const app = appOfPage.get(page);
    if (app === undefined) throw new Error('page was not created by the launch fixture');
    if (!(await switchSkinViaNativeMenu(app, page, id))) {
      throw new Error('native menu has no skin item for ' + id);
    }
    return;
  }
  await requireUsableSkin(page, id);
  await page.getByRole('menuitem', { name: 'View', exact: true }).click();
  await page.getByRole('menuitemradio', { name: SKIN_NAMES[id], exact: true }).click();
  await waitForSkin(page, id);
}

/** Switches skin through the native application menu item (the macOS and fallback path). */
export async function switchSkinViaNativeMenu(
  app: ElectronApplication,
  page: Page,
  id: SkinId,
): Promise<boolean> {
  await requireUsableSkin(page, id);
  const clicked = await app.evaluate(({ Menu }, skinId) => {
    const item = Menu.getApplicationMenu()?.getMenuItemById(`skin:${skinId}`);
    if (item === null || item === undefined) return false;
    item.click();
    return true;
  }, id);
  if (clicked) await waitForSkin(page, id);
  return clicked;
}

export async function setWindowSize(
  app: ElectronApplication,
  width: number,
  height: number,
): Promise<{ readonly width: number; readonly height: number }> {
  return app.evaluate(
    async ({ BrowserWindow }, size) => {
      const win = BrowserWindow.getAllWindows()[0];
      if (win === undefined) throw new Error('no window');
      if (win.isMaximized()) win.unmaximize();
      win.setSize(size.w, size.h);
      // An occluded test window may skip rendering frames, so ResizeObserver (which picks the
      // layout variant) would not run. Capturing a frame forces one rendering update.
      await win.webContents.capturePage();
      const [w, h] = win.getContentSize();
      return { width: w ?? 0, height: h ?? 0 };
    },
    { w: width, h: height },
  );
}

export interface LayoutProblems {
  readonly horizontalScroll: boolean;
  readonly verticalScroll: boolean;
  readonly scrollRegions: readonly string[];
  readonly offscreen: readonly string[];
  readonly clippedText: readonly string[];
}

/** Geometry audit of the live page: page scroll, nested scroll regions, controls outside the viewport and clipped text. */
export async function auditLayout(page: Page): Promise<LayoutProblems> {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const vw = doc.clientWidth;
    const vh = doc.clientHeight;
    const label = (el: Element): string =>
      `${el.tagName.toLowerCase()}[${el.getAttribute('data-part') ?? el.getAttribute('aria-label') ?? ''}]`;
    const visible = (el: Element): boolean => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    };
    const scrollRegions: string[] = [];
    const clippedText: string[] = [];
    for (const el of Array.from(document.body.querySelectorAll('*'))) {
      if (!visible(el)) continue;
      const s = getComputedStyle(el);
      const scrolls = (v: string): boolean => v === 'auto' || v === 'scroll';
      if (
        (scrolls(s.overflowY) && el.scrollHeight > el.clientHeight + 1) ||
        (scrolls(s.overflowX) && el.scrollWidth > el.clientWidth + 1)
      ) {
        scrollRegions.push(label(el));
      }
      const own = Array.from(el.childNodes).some(
        (n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '',
      );
      if (
        own &&
        s.textOverflow !== 'ellipsis' &&
        s.overflow !== 'visible' &&
        el.scrollWidth > el.clientWidth + 1
      ) {
        clippedText.push(label(el));
      }
    }
    const offscreen = Array.from(
      document.querySelectorAll(
        'button, input, [role="slider"], canvas, [data-part="playlist-items"]',
      ),
    )
      .filter(visible)
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.right > vw + 1 || r.bottom > vh + 1 || r.left < -1 || r.top < -1;
      })
      .map(label);
    return {
      horizontalScroll: doc.scrollWidth > vw + 1,
      verticalScroll: doc.scrollHeight > vh + 1,
      scrollRegions,
      offscreen,
      clippedText,
    };
  });
}

/** Pairs of visible interactive controls whose boxes overlap by more than a few pixels. */
export async function overlappingControls(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('button, input[type="range"]'))
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0);
    const name = (el: Element): string =>
      el.getAttribute('aria-label') ?? el.getAttribute('data-part') ?? el.tagName;
    const out: string[] = [];
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        const a = items[i];
        const b = items[j];
        if (a === undefined || b === undefined) continue;
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (w > 3 && h > 3)
          out.push(`${name(a.el)} x ${name(b.el)} (${Math.round(w)}x${Math.round(h)})`);
      }
    }
    return out;
  });
}
