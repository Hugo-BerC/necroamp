import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Page } from '@playwright/test';
import {
  removeAudioFiles,
  waitForSkin,
  writeAudioFiles,
  type AudioFiles,
} from '../e2e/fixtures/skin-helpers';
import { REPO_ROOT, expect, packagedExecutable, test } from './launch';

// PACKAGED-EXECUTABLE smoke tests (dist/win-unpacked/NecroAmp.exe by default). These are not development-mode tests,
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

test.describe('packaged executable: static package contents', () => {
  test('fuses read from the binary match the production policy', () => {
    const buf = readFileSync(packagedExecutable());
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
    const resources = path.join(path.dirname(packagedExecutable()), 'resources');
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

test.describe('packaged executable: production switch guard (shipped build, PK-1)', () => {
  test.skip(process.platform !== 'win32', 'packaged smoke is validated on Windows x64 only');

  for (const sw of ['--remote-debugging-port=0', '--inspect=0', '--no-sandbox']) {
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
    const resources = path.join(path.dirname(packagedExecutable()), 'resources');
    const asar = readFileSync(path.join(resources, 'app.asar')).toString('latin1');
    // The main bundle names the field, so look for the field set to true (package.json form).
    expect(/"necroampTestHarness"\s*:\s*true/.test(asar)).toBe(false);
  });
});

test.describe('packaged executable: runtime (Windows x64 only; renderer-observable, CDP attach)', () => {
  test.skip(process.platform !== 'win32', 'packaged smoke is validated on Windows x64 only');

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
    expect(JSON.stringify(info)).toContain('1.0.0-beta.1');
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
    expect(skins).toEqual(['analog-1984:ok', 'foundation:ok', 'morgul-revenant:ok']);
    for (const [id, name] of [
      ['morgul-revenant', 'Morgul Revenant'],
      ['analog-1984', 'Analog 1984'],
      ['foundation', 'Foundation'],
    ] as const) {
      await page.getByRole('menuitem', { name: 'View', exact: true }).click();
      await page.getByRole('menuitemradio', { name, exact: true }).click();
      await waitForSkin(page, id);
    }
  });

  test('in-app menu bar offers File and View with the skin choices', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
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
    expect(code).toBe(0);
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
