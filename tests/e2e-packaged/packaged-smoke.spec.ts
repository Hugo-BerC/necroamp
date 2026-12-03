import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Page } from '@playwright/test';
import {
  removeAudioFiles,
  waitForSkin,
  type SkinId,
  writeAudioFiles,
  type AudioFiles,
} from '../e2e/fixtures/skin-helpers';
import { readAsarFile, readAsarHeader } from './asar';
import { resolvePackagedLayout } from './layout';
import { REPO_ROOT, expect, packagedExecutable, test } from './launch';

// PACKAGED-EXECUTABLE smoke tests (dist/win-unpacked/NecroAmp.exe, dist/linux-unpacked/necroamp or the macOS .app bundle). These are not development-mode tests,
// not production-build (out/) tests, not installer tests and not human acceptance. Audio assertions prove the media
// element and analyser run; nothing here proves anything is audible. Fixtures are generated into the OS temp dir at
// run time and are not part of the package. No network, token or real dialog is used: tracks enter through the
// app's own persisted playlist.json, seeded in the isolated profile (see launch.ts).
const FUSE_SENTINEL = 'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX';
const FUSE_NAMES = [
  'RunAsNode',
  'EnableCookieEncryption',
  'EnableNodeOptionsEnvironmentVariable',
  'EnableNodeCliInspectArguments',
  'EnableEmbeddedAsarIntegrityValidation',
  'OnlyLoadAppFromAsar',
  'LoadBrowserProcessSpecificV8Snapshot',
  'GrantFileProtocolExtraPrivileges',
] as const;

let files: AudioFiles;
test.beforeAll(() => {
  files = writeAudioFiles();
});
test.afterAll(() => removeAudioFiles(files));

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function litColors(page: Page): Promise<number> {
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

const IS_MAC = process.platform === 'darwin';
/**
 * macOS has no in-app menu bar: the native application menu replaces it, and a native menu cannot be driven from the
 * renderer or over CDP. It is driven through the macOS accessibility API (System Events via osascript), which is what a
 * user's click on the menu does. This needs the Accessibility permission for the process that runs the tests.
 */
function macMenu(statement: string): string {
  const script = `tell application "System Events" to tell process "NecroAmp" to ${statement}`;
  const r = spawnSync('osascript', ['-e', script], { encoding: 'utf8', timeout: 20_000 });
  if (r.status !== 0) throw new Error(`osascript failed (${String(r.status)}): ${r.stderr}`);
  return r.stdout.trim();
}
const MAC_SKIN_MENU = 'menu "Skin" of menu item "Skin" of menu "View" of menu bar 1';
/**
 * Switches the skin the way the platform offers it: the in-app View menu on Windows and Linux, the native View > Skin
 * menu item on macOS.
 */
async function switchSkin(page: Page, id: SkinId, name: string): Promise<void> {
  if (IS_MAC) {
    macMenu(`click menu item "${name}" of ${MAC_SKIN_MENU}`);
  } else {
    await page.getByRole('menuitem', { name: 'View', exact: true }).click();
    await page.getByRole('menuitemradio', { name, exact: true }).click();
  }
  try {
    await waitForSkin(page, id);
  } catch (error) {
    const seen = await page
      .evaluate(() => {
        const root = document.querySelector<HTMLElement>('[data-part="skin-root"]');
        return root === null ? 'no skin root' : JSON.stringify({ ...root.dataset });
      })
      .catch(() => 'page unavailable');
    throw new Error(`skin ${id} did not become ready; skin root: ${seen}`, { cause: error });
  }
}
test.describe('packaged executable: static package contents', () => {
  test('fuses read from the binary match the production policy', () => {
    const buf = readFileSync(resolvePackagedLayout(packagedExecutable()).fuseBinary);
    const at = buf.indexOf(FUSE_SENTINEL);
    expect(at).toBeGreaterThan(0);
    const len = buf[at + FUSE_SENTINEL.length + 1] as number;
    expect(len).toBeGreaterThanOrEqual(FUSE_NAMES.length);
    const state = (i: number): boolean => buf[at + FUSE_SENTINEL.length + 2 + i] === 0x31;
    const actual = Object.fromEntries(FUSE_NAMES.map((n, i) => [n, state(i)]));
    expect(actual).toEqual({
      RunAsNode: false,
      EnableCookieEncryption: true,
      EnableNodeOptionsEnvironmentVariable: false,
      EnableNodeCliInspectArguments: false,
      EnableEmbeddedAsarIntegrityValidation: true,
      OnlyLoadAppFromAsar: true,
      LoadBrowserProcessSpecificV8Snapshot: false,
      GrantFileProtocolExtraPrivileges: false,
    });
  });

  test('ships app.asar and built-in skins outside it, and no test fixtures or engineering files', () => {
    const resources = resolvePackagedLayout(packagedExecutable()).resourcesDir;
    expect(existsSync(path.join(resources, 'app.asar'))).toBe(true);
    expect(existsSync(path.join(resources, 'app'))).toBe(false);
    for (const id of ['morgul-revenant', 'analog-1984']) {
      expect(existsSync(path.join(resources, 'skins', id, 'skin.json'))).toBe(true);
    }
    const top = readdirSync(resources).map((n) => n.toLowerCase());
    for (const banned of [
      'tests',
      'fixtures',
      '.agents',
      '.worktrees',
      'docs',
      '.kiro',
      'wasm-media-encoders',
    ]) {
      expect(top).not.toContain(banned);
    }
    const asar = readFileSync(path.join(resources, 'app.asar')).toString('latin1');
    for (const banned of ['wasm-media-encoders', 'axe-core', 'tests/fixtures', '.agents/']) {
      expect(asar.includes(banned), `app.asar must not contain ${banned}`).toBe(false);
    }
  });
});

test.describe('packaged executable: license notices', () => {
  test('ships the project LICENSE, THIRD_PARTY_NOTICES.md, skin license records and the Electron notices', () => {
    const layout = resolvePackagedLayout(packagedExecutable());
    const resources = layout.resourcesDir;
    // The project license and the generated third-party notices travel inside every app (extraResources).
    const license = readFileSync(path.join(resources, 'LICENSE'), 'utf8');
    expect(license).toContain('MIT License');
    expect(license).toBe(readFileSync(path.join(REPO_ROOT, 'LICENSE'), 'utf8'));
    const notices = readFileSync(path.join(resources, 'THIRD_PARTY_NOTICES.md'), 'utf8');
    expect(notices).toBe(readFileSync(path.join(REPO_ROOT, 'THIRD_PARTY_NOTICES.md'), 'utf8'));
    expect(notices).toContain('# Third-party notices');
    expect(notices).toContain('LICENSES.chromium.html');
    // Every bundled skin carries its asset license record next to its manifest (product principle 6).
    for (const id of ['morgul-revenant', 'analog-1984']) {
      expect(existsSync(path.join(layout.skinsDir, id, 'LICENSE-ASSETS.md')), id).toBe(true);
    }
    expect(existsSync(path.join(layout.skinsDir, 'morgul-revenant', 'PROVENANCE.md'))).toBe(true);
    // Electron redistributes Chromium: its license (renamed LICENSE.electron.txt by electron-builder) and LICENSES.chromium.html stay next to the executable on
    // Windows and Linux. On macOS the .app bundle does not carry them at the top level; they are reported, not required.
    if (layout.platform === 'darwin') {
      const found = ['LICENSE', 'LICENSE.electron.txt', 'LICENSES.chromium.html'].filter((n) =>
        existsSync(path.join(path.dirname(layout.resourcesDir), n)),
      );
      test.info().annotations.push({
        type: 'note',
        description: `Electron notice files directly in Contents/: ${found.join(', ') || 'none'}`,
      });
    } else {
      for (const name of ['LICENSE.electron.txt', 'LICENSES.chromium.html']) {
        expect(existsSync(path.join(layout.appRoot, name)), `${name} next to the executable`).toBe(
          true,
        );
      }
    }
  });
});

test.describe('packaged executable: ASAR integrity metadata and icons', () => {
  test('the embedded ASAR integrity value equals the SHA-256 of the real app.asar header (macOS, Windows)', () => {
    const layout = resolvePackagedLayout(packagedExecutable());
    const { headerHash } = readAsarHeader(layout.asarPath);
    expect(headerHash).toMatch(/^[0-9a-f]{64}$/);
    if (layout.platform === 'darwin') {
      const plist = readFileSync(layout.infoPlist as string, 'utf8');
      const m =
        /<key>ElectronAsarIntegrity<\/key>\s*<dict>\s*<key>Resources\/app\.asar<\/key>\s*<dict>\s*<key>algorithm<\/key>\s*<string>SHA256<\/string>\s*<key>hash<\/key>\s*<string>([0-9a-f]{64})<\/string>/.exec(
          plist,
        );
      expect(
        m,
        'Info.plist must carry ElectronAsarIntegrity for Resources/app.asar',
      ).not.toBeNull();
      expect(m?.[1]).toBe(headerHash);
    } else if (layout.platform === 'win32') {
      // The ElectronAsar resource is a JSON string inside the exe; its encoding is not assumed, so search both.
      const exe = readFileSync(layout.fuseBinary);
      const found =
        exe.includes(Buffer.from(headerHash, 'utf8')) ||
        exe.includes(Buffer.from(headerHash, 'utf16le'));
      expect(found, 'NecroAmp.exe must embed the app.asar header hash').toBe(true);
    } else {
      // Electron does not enforce ASAR integrity on Linux (docs: asar-integrity, "Version support"); the fuse is set
      // but has no effect, which asar-tamper.spec.ts documents. Nothing to compare here.
      test.info().annotations.push({
        type: 'note',
        description: 'ASAR integrity is not supported by Electron on Linux',
      });
    }
  });
  test('the application icon is embedded and is not the stock Electron icon', () => {
    const layout = resolvePackagedLayout(packagedExecutable());
    if (layout.platform === 'darwin') {
      const plist = readFileSync(layout.infoPlist as string, 'utf8');
      const icon = /<key>CFBundleIconFile<\/key>\s*<string>([^<]+)<\/string>/.exec(plist)?.[1];
      expect(icon, 'CFBundleIconFile').toBeDefined();
      expect(icon?.toLowerCase()).not.toBe('electron.icns');
      const file = path.join(layout.resourcesDir, icon as string);
      expect(existsSync(file)).toBe(true);
      const sha = (p: string): string => createHash('sha256').update(readFileSync(p)).digest('hex');
      expect(sha(file)).toBe(sha(path.join(REPO_ROOT, 'resources', 'icon.icns')));
    } else if (layout.platform === 'win32') {
      // A PNG-compressed image of resources/icon.ico must appear verbatim in the exe's icon resources.
      const ico = readFileSync(path.join(REPO_ROOT, 'resources', 'icon.ico'));
      const exe = readFileSync(layout.fuseBinary);
      const count = ico.readUInt16LE(4);
      let embedded = 0;
      for (let i = 0; i < count; i += 1) {
        const size = ico.readUInt32LE(6 + i * 16 + 8);
        const offset = ico.readUInt32LE(6 + i * 16 + 12);
        const image = ico.subarray(offset, offset + size);
        if (image.subarray(1, 4).toString('latin1') === 'PNG' && exe.includes(image)) embedded += 1;
      }
      expect(embedded, 'icon.ico PNG images embedded in NecroAmp.exe').toBeGreaterThan(0);
    } else {
      // The unpacked Linux directory carries no icon file; the icon ships in the DEB and AppImage and is checked by
      // scripts/verify-installers.mjs.
      test.info().annotations.push({
        type: 'note',
        description: 'Linux icon is checked in the DEB and AppImage',
      });
    }
  });
});
test.describe('packaged executable: production switch guard (shipped build, PK-1)', () => {
  for (const sw of [
    '--remote-debugging-port=0',
    '-remote-debugging-port=0',
    '/remote-debugging-port=0',
    '--inspect=0',
    '--no-sandbox',
  ]) {
    test(`the shipped binary refuses ${sw}: non-zero exit, no window, no DevTools endpoint`, async () => {
      const profile = mkdtempSync(path.join(tmpdir(), 'necroamp-guard-'));
      try {
        const child = spawn(packagedExecutable(), [`--user-data-dir=${profile}`, sw], {
          stdio: ['ignore', 'pipe', 'pipe'],
        });
        let output = '';
        child.stdout.on('data', (d: Buffer) => (output += d.toString()));
        child.stderr.on('data', (d: Buffer) => (output += d.toString()));
        const code = await new Promise<number | null>((resolve) => {
          const timer = setTimeout(() => {
            child.kill();
            resolve(null);
          }, 20_000);
          child.once('exit', (c) => {
            clearTimeout(timer);
            resolve(c);
          });
        });
        expect(code, output).toBe(78);
        expect(output).toContain('startup.forbidden_switches');
        expect(output).not.toContain('DevTools listening');
        expect(existsSync(path.join(profile, 'DevToolsActivePort'))).toBe(false);
        // The window is created only after ready; the process left before registering anything.
        expect(existsSync(path.join(profile, 'playlist.json'))).toBe(false);
      } finally {
        rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      }
    });
  }

  test('the shipped app.asar does not carry the harness flag', () => {
    const asar = readFileSync(resolvePackagedLayout(packagedExecutable()).asarPath).toString(
      'latin1',
    );
    // The main bundle names the field, so look for the field set to true (package.json form).
    expect(/"necroampTestHarness"\s*:\s*true/.test(asar)).toBe(false);
    const pkg = readAsarFile(resolvePackagedLayout(packagedExecutable()).asarPath, 'package.json');
    expect(pkg).not.toBeNull();
    expect(JSON.parse((pkg as Buffer).toString('utf8'))).not.toHaveProperty('necroampTestHarness');
  });
});

test.describe('packaged executable: runtime (harness build; renderer-observable, CDP attach)', () => {
  test('starts with one app://renderer window, the product title and no console errors', async ({
    page,
    packaged,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(page.url()).toMatch(/^app:\/\/renderer\//);
    expect(await page.title()).toContain('NecroAmp');
    expect(page.context().pages()).toHaveLength(1);
    expect(packaged.child.exitCode).toBeNull();
    expect(errors).toEqual([]);
  });

  test('production configuration visible from the renderer: sandboxed, isolated, no Node, no raw IPC', async ({
    page,
  }) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const g = await page.evaluate(() => ({
      require: typeof (globalThis as { require?: unknown }).require,
      process: typeof (globalThis as { process?: unknown }).process,
      ipc: 'ipcRenderer' in window,
      keys: Object.keys(window.necroamp).sort(),
      frozen: Object.isFrozen(window.necroamp),
    }));
    expect(g).toMatchObject({ require: 'undefined', process: 'undefined', ipc: false });
    expect(g.keys).toEqual(['app', 'github', 'library', 'menu', 'playlist', 'skins', 'window']);
    const info = await page.evaluate(() => window.necroamp.app.getInfo());
    expect(JSON.stringify(info)).toContain('1.0.0-beta.2');
  });

  test('DevTools stay closed after F12 and Ctrl+Shift+I (production policy)', async ({
    page,
    packaged,
  }) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.keyboard.press('F12');
    await page.keyboard.press('Control+Shift+I');
    await page.waitForTimeout(1500);
    const session = await packaged.browser.newBrowserCDPSession();
    const { targetInfos } = (await session.send('Target.getTargets')) as {
      targetInfos: { type: string; url: string }[];
    };
    expect(targetInfos.filter((t) => t.url.startsWith('devtools://'))).toEqual([]);
  });

  test('discovers the built-in skins from resources/skins and switches at runtime', async ({
    page,
  }) => {
    await waitForSkin(page, 'foundation');
    const skins = await page.evaluate(async () => {
      const r = await (
        window.necroamp as unknown as {
          skins: { list(): Promise<{ data: { skins: { id: string; status: string }[] } }> };
        }
      ).skins.list();
      return r.data.skins.map((s) => `${s.id}:${s.status}`).sort();
    });
    expect(skins).toEqual([
      'analog-1984:ok',
      'biomechanical-nightmare:ok',
      'foundation:ok',
      'morgul-revenant:ok',
      'necrotic-laboratory:ok',
    ]);
    for (const [id, name] of [
      ['morgul-revenant', 'Morgul Revenant'],
      ['analog-1984', 'Analog 1984'],
      ['foundation', 'Foundation'],
    ] as const) {
      await switchSkin(page, id, name);
    }
  });

  test('menus: in-app File and View menus on Windows and Linux, native menu only on macOS', async ({
    page,
  }) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    if (IS_MAC) {
      // Native application menu, read through the accessibility API.
      const bar = macMenu('get name of every menu bar item of menu bar 1');
      for (const title of ['File', 'View']) expect(bar).toContain(title);
      const skins = macMenu(`get name of every menu item of ${MAC_SKIN_MENU}`);
      for (const name of ['Foundation', 'Morgul Revenant', 'Analog 1984'])
        expect(skins).toContain(name);
      await expect(page.locator('[data-part="title-bar"]')).toHaveAttribute(
        'data-platform',
        'darwin',
      );
      await expect(page.locator('[data-part="menubar"]')).toHaveCount(0);
      return;
    }
    await expect(page.getByRole('menuitem', { name: 'File', exact: true })).toBeVisible();
    await page.getByRole('menuitem', { name: 'View', exact: true }).click();
    for (const name of ['Foundation', 'Morgul Revenant', 'Analog 1984']) {
      await expect(page.getByRole('menuitemradio', { name, exact: true })).toBeVisible();
    }
  });

  test.describe('with a seeded playlist', () => {
    // Overrides the option fixture so it reads the paths generated in beforeAll.
    // eslint-disable-next-line no-empty-pattern
    test.use({ seedPlaylist: async ({}, use) => use(files.tracks) });

    test('restores a persisted playlist, decodes and plays local audio; EQ, spectrum and waveform work', async ({
      page,
    }) => {
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('[data-part="playlist-count"]')).toHaveText('3 tracks');
      await expect(page.getByText('Crypt Bells').first()).toBeVisible();
      await button(page, 'Play').click();
      const media = (): Promise<{ paused: boolean; t: number; err: number | null }> =>
        page.evaluate(() => {
          const el = document.querySelector<HTMLAudioElement>('audio[data-part="audio-source"]');
          if (el === null) throw new Error('audio element missing');
          return { paused: el.paused, t: el.currentTime, err: el.error?.code ?? null };
        });
      await expect.poll(async () => (await media()).paused).toBe(false);
      await expect.poll(async () => (await media()).t, { timeout: 15_000 }).toBeGreaterThan(0.3);
      expect((await media()).err).toBeNull();
      await expect(page.getByRole('heading', { name: 'Equalizer', exact: true })).toBeVisible();
      await expect(page.locator('#eq-preamp-slider')).toBeVisible();
      await expect.poll(() => litColors(page), { timeout: 15_000 }).toBeGreaterThan(2);
      await button(page, 'Show waveform').click();
      await expect(button(page, 'Show spectrum')).toBeVisible();
      await expect.poll(() => litColors(page), { timeout: 15_000 }).toBeGreaterThan(2);
      await button(page, 'Pause').click();
      await expect.poll(async () => (await media()).paused).toBe(true);
      // Playlist: Next moves the current item and playback stays in the 3-track list.
      await button(page, 'Next').click();
      await expect(page.locator('[data-part="playlist-count"]')).toHaveText('3 tracks');
    });
  });

  test('NecroGit workspace opens offline and closes', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.locator('[data-part="necrogit-toggle"]').click();
    await expect(page.getByLabel('Open repository (owner/name or GitHub address)')).toBeVisible();
    await page.getByRole('button', { name: 'Close NecroGit' }).click();
    await expect(page.getByLabel('Open repository (owner/name or GitHub address)')).toBeHidden();
  });

  test('closing the browser session shuts the app down with exit code 0 within five seconds', async ({
    page,
    packaged,
  }) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const t0 = Date.now();
    const session = await packaged.browser.newBrowserCDPSession();
    await session.send('Browser.close').catch(() => undefined);
    const code = await Promise.race([
      packaged.exit,
      new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), 5_000)),
    ]);
    expect(code, `app logs: ${packaged.logs.join(' | ')}`).toBe(0);
    expect(Date.now() - t0).toBeLessThan(5_500);
  });
});

test.describe('packaged executable: opt-in screenshots', () => {
  test.skip(
    process.platform !== 'win32' || process.env['NECROAMP_CAPTURE_SCREENSHOTS'] !== '1',
    'set NECROAMP_CAPTURE_SCREENSHOTS=1 on Windows',
  );
  // eslint-disable-next-line no-empty-pattern
  test.use({ seedPlaylist: async ({}, use) => use(files.tracks) });
  test('captures each built-in skin from the packaged build', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('[data-part="playlist-count"]')).toHaveText('3 tracks');
    await button(page, 'Play').click();
    await expect(button(page, 'Pause')).toBeVisible();
    for (const [id, name] of [
      ['foundation', 'Foundation'],
      ['morgul-revenant', 'Morgul Revenant'],
      ['analog-1984', 'Analog 1984'],
    ] as const) {
      await page.getByRole('menuitem', { name: 'View', exact: true }).click();
      await page.getByRole('menuitemradio', { name, exact: true }).click();
      await waitForSkin(page, id);
      await page.waitForTimeout(1200);
      await page.screenshot({
        path: path.join(REPO_ROOT, 'docs', 'screenshots', `packaged-${id}.png`),
      });
    }
  });
});
