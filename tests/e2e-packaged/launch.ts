import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, test as base, type Browser, type Page } from '@playwright/test';

// Packaged-executable launch fixture.
// Why not _electron.launch: the production build disables the fuse EnableNodeCliInspectArguments, so Electron ignores the
// --inspect flag Playwright's Electron mode needs. The hardened binary therefore cannot be driven in Electron mode, and
// there is no main-process handle (no app.evaluate). We spawn the real executable with Chromium's
// --remote-debugging-port=0 (allowed) and attach to the renderer over CDP. Assertions are limited to what is observable
// from the renderer, the CDP browser session, the process and the filesystem.
// Isolation: the packaged app ignores NECROAMP_E2E_USER_DATA, and on Windows it also ignores an APPDATA override (the
// known-folder API is used). Chromium's --user-data-dir switch is honored and moves userData (playlist.json,
// skin-preference.json, Chromium state) into a temporary directory, so the tester's real profile is never touched.
// Never run this suite while a separately launched NecroAmp is open on the same machine.
export const REPO_ROOT = path.resolve(__dirname, '..', '..');

const exited = (c: ChildProcess): boolean => c.exitCode !== null || c.signalCode !== null;

export function packagedExecutable(): string {
  const fromEnv = process.env['NECROAMP_PACKAGED_EXE'];
  if (fromEnv !== undefined && fromEnv !== '') return path.resolve(fromEnv);
  if (process.platform === 'win32')
    return path.join(REPO_ROOT, 'dist', 'win-unpacked', 'NecroAmp.exe');
  if (process.platform === 'linux')
    return path.join(REPO_ROOT, 'dist', 'linux-unpacked', 'necroamp');
  return path.join(REPO_ROOT, 'dist', 'mac-arm64', 'NecroAmp.app', 'Contents', 'MacOS', 'NecroAmp');
}

/** Harness build (pnpm package:harness): same code, fuses and asar settings plus the necroampTestHarness flag. */
export function harnessExecutable(): string {
  const fromEnv = process.env['NECROAMP_HARNESS_EXE'];
  if (fromEnv !== undefined && fromEnv !== '') return path.resolve(fromEnv);
  const root = path.join(REPO_ROOT, 'dist-harness');
  if (process.platform === 'win32') return path.join(root, 'win-unpacked', 'NecroAmp.exe');
  if (process.platform === 'linux') return path.join(root, 'linux-unpacked', 'necroamp');
  const dir = process.arch === 'arm64' ? 'mac-arm64' : 'mac';
  return path.join(root, dir, 'NecroAmp.app', 'Contents', 'MacOS', 'NecroAmp');
}

export interface PackagedApp {
  readonly browser: Browser;
  readonly profile: string;
  readonly child: ChildProcess;
  readonly logs: string[];
  readonly exe: string;
  readonly exit: Promise<number | null>;
}

/**
 * Optional seed: paths written to the isolated profile's playlist.json before launch. This is the persisted format the app
 * itself writes (schemaVersion 1), so startup restore loads them. It replaces the dialog stub used in development-mode
 * tests, which needs a main-process handle the hardened binary does not offer.
 */
export async function launchPackaged(seedPlaylist: readonly string[] = []): Promise<PackagedApp> {
  const exe = harnessExecutable();
  if (!existsSync(exe))
    throw new Error(`Harness executable not found: ${exe}. Run "pnpm package:harness" first.`);
  const profile = path.normalize(mkdtempSync(path.join(tmpdir(), 'necroamp-pk-')));
  const userData = path.join(profile, 'user-data');
  mkdirSync(userData, { recursive: true });
  if (seedPlaylist.length > 0) {
    writeFileSync(
      path.join(userData, 'playlist.json'),
      JSON.stringify({ schemaVersion: 1, items: seedPlaylist.map((p) => ({ path: p })) }),
    );
  }
  const env: NodeJS.ProcessEnv = { ...process.env };
  // Test-only and development-only variables must not leak into the packaged run.
  for (const key of [
    'NECROAMP_E2E_USER_DATA',
    'NECROAMP_GITHUB_CLIENT_ID',
    'ELECTRON_RENDERER_URL',
    'ELECTRON_RUN_AS_NODE',
  ]) {
    delete env[key];
  }
  const child = spawn(exe, [`--user-data-dir=${userData}`, '--remote-debugging-port=0'], {
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const logs: string[] = [];
  const exit = new Promise<number | null>((resolve) => child.once('exit', (code) => resolve(code)));
  const wsUrl = new Promise<string>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`No DevTools endpoint. Logs: ${logs.join(' | ')}`)),
      20_000,
    );
    const collect = (chunk: Buffer | string): void => {
      for (const line of chunk.toString().split(/\r?\n/)) {
        if (line === '') continue;
        logs.push(line);
        const m = /DevTools listening on (ws:\/\/\S+)/.exec(line);
        if (m?.[1] !== undefined) {
          clearTimeout(timer);
          resolve(m[1]);
        }
      }
    };
    child.stdout?.on('data', collect);
    child.stderr?.on('data', collect);
    void exit.then((code) => {
      clearTimeout(timer);
      reject(
        new Error(`Packaged app exited early (code ${String(code)}). Logs: ${logs.join(' | ')}`),
      );
    });
  });
  // Fail closed if the app is not using the isolated profile (it would then be reading the tester's real data).
  const ws0 = await wsUrl;
  const marker = path.join(userData, 'DevToolsActivePort');
  for (let i = 0; i < 50 && !existsSync(marker); i += 1)
    await new Promise((r) => setTimeout(r, 100));
  if (!existsSync(marker)) {
    child.kill();
    throw new Error('Packaged app did not adopt the isolated --user-data-dir; aborting.');
  }
  // The endpoint is announced slightly before it accepts connections; retry briefly.
  const ws = ws0;
  let browser: Browser | undefined;
  for (let i = 0; browser === undefined; i += 1) {
    try {
      browser = await chromium.connectOverCDP(ws);
    } catch (error) {
      if (i >= 10 || exited(child)) throw error;
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  return { browser, profile, child, logs, exe, exit };
}

export async function shutdownPackaged(p: PackagedApp): Promise<void> {
  if (!exited(p.child)) {
    await Promise.race([
      p.browser.close().catch(() => undefined),
      new Promise<void>((r) => setTimeout(r, 3_000)),
    ]);
    if (!exited(p.child)) p.child.kill();
    await Promise.race([p.exit, new Promise((r) => setTimeout(r, 5_000))]);
    if (!exited(p.child)) {
      spawn('taskkill', ['/pid', String(p.child.pid), '/t', '/f'], { stdio: 'ignore' });
      await p.exit;
    }
  }
  rmSync(p.profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}

interface Fixtures {
  seedPlaylist: readonly string[];
  packaged: PackagedApp;
  page: Page;
}

export const test = base.extend<Fixtures>({
  seedPlaylist: [[], { option: true }],
  packaged: async ({ seedPlaylist }, use) => {
    const p = await launchPackaged(seedPlaylist);
    try {
      await use(p);
    } finally {
      await shutdownPackaged(p);
    }
  },
  page: async ({ packaged }, use) => {
    const context = packaged.browser.contexts()[0];
    if (context === undefined) throw new Error('no browser context');
    const page = context.pages()[0] ?? (await context.waitForEvent('page'));
    await page.waitForLoadState('domcontentloaded');
    await use(page);
  },
});
export { expect } from '@playwright/test';
