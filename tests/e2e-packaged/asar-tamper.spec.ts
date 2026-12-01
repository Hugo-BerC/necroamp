import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { tamperAsarContent, tamperAsarHeader } from './asar';
import { killTree, packagedExecutable } from './launch';
import { resolvePackagedLayout } from './layout';

// ASAR integrity tamper regression test (shipped build). A copy of the unpacked app directory (or the macOS .app) gets one
// hex digit of its app.asar header changed. Electron validates the header against the hash embedded at package time
// (Info.plist on macOS, the ElectronAsar resource on Windows) and must terminate. An untampered copy of the same directory
// is the control: it must start and stay alive, so the test cannot pass because the copy itself is broken.
// Linux: Electron does not support ASAR integrity there (https://www.electronjs.org/docs/latest/tutorial/asar-integrity,
// "Version support": macOS >= 16, Windows >= 30), so the tamper assertion is skipped on Linux and only the control runs.

function copyApp(source: string, destination: string): void {
  if (process.platform === 'darwin') {
    const r = spawnSync('ditto', [source, destination]);
    if (r.status !== 0) throw new Error(`ditto failed: ${r.stderr.toString()}`);
  } else if (process.platform === 'linux') {
    const r = spawnSync('cp', ['-a', source, destination]);
    if (r.status !== 0) throw new Error(`cp failed: ${r.stderr.toString()}`);
  } else {
    cpSync(source, destination, { recursive: true });
  }
}

interface Run {
  readonly child: ChildProcess;
  readonly exit: Promise<{ code: number | null; signal: NodeJS.Signals | null }>;
  readonly output: () => string;
}

function start(exe: string, userData: string): Run {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of ['ELECTRON_RUN_AS_NODE', 'NECROAMP_E2E_USER_DATA', 'NECROAMP_GITHUB_CLIENT_ID'])
    delete env[key];
  const child = spawn(exe, [`--user-data-dir=${userData}`], {
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let text = '';
  child.stdout?.on('data', (d: Buffer) => (text += d.toString()));
  child.stderr?.on('data', (d: Buffer) => (text += d.toString()));
  const exit = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) =>
    child.once('exit', (code, signal) => resolve({ code, signal })),
  );
  return { child, exit, output: () => text };
}

const wait = (ms: number): Promise<'alive'> => new Promise((r) => setTimeout(() => r('alive'), ms));

test.describe('packaged executable: ASAR integrity tamper test (shipped build)', () => {
  let work: string;
  test.beforeEach(() => {
    work = mkdtempSync(path.join(tmpdir(), 'necroamp-tamper-'));
  });
  test.afterEach(() => {
    rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  });

  function prepare(name: string): { exe: string; asar: string; userData: string } {
    const layout = resolvePackagedLayout(packagedExecutable());
    const root = path.join(work, name);
    copyApp(layout.appRoot, root);
    const relative = (p: string): string => path.relative(layout.appRoot, p);
    return {
      exe: path.join(root, relative(packagedExecutable())),
      asar: path.join(root, relative(layout.asarPath)),
      userData: path.join(work, `${name}-user-data`),
    };
  }

  test('control: an untampered copy starts and stays alive for five seconds', async () => {
    const { exe, userData } = prepare('control');
    expect(existsSync(exe)).toBe(true);
    const run = start(exe, userData);
    try {
      const first = await Promise.race([run.exit, wait(5_000)]);
      expect(first, `control exited early: ${run.output()}`).toBe('alive');
    } finally {
      await killTree(run.child, run.exit);
    }
  });

  test('one changed byte in the copied app.asar header makes the app refuse to start', async () => {
    test.skip(
      process.platform === 'linux',
      'Electron does not enforce ASAR integrity on Linux (official docs, asar-integrity: macOS and Windows only)',
    );
    const { exe, asar, userData } = prepare('tampered');
    tamperAsarHeader(asar);
    const run = start(exe, userData);
    try {
      const result = await Promise.race([
        run.exit,
        new Promise<'alive'>((r) => setTimeout(() => r('alive'), 20_000)),
      ]);
      expect(result, `tampered copy was still running after 20 s: ${run.output()}`).not.toBe(
        'alive',
      );
      const { code, signal } = result as { code: number | null; signal: NodeJS.Signals | null };
      expect(
        code !== 0 || signal !== null,
        `exit code ${String(code)} signal ${String(signal)}`,
      ).toBe(true);
      // The app aborted before it could register anything in the profile.
      expect(existsSync(path.join(userData, 'playlist.json'))).toBe(false);
    } finally {
      await killTree(run.child, run.exit);
    }
  });

  test('one changed byte inside out/main/index.js (header untouched) makes the app refuse to start', async () => {
    test.skip(
      process.platform === 'linux',
      'Electron does not enforce ASAR integrity on Linux (official docs, asar-integrity: macOS and Windows only)',
    );
    const { exe, asar, userData } = prepare('tampered-content');
    tamperAsarContent(asar, 'out/main/index.js');
    const run = start(exe, userData);
    try {
      const result = await Promise.race([run.exit, wait(20_000)]);
      expect(
        result,
        `content-tampered copy was still running after 20 s: ${run.output()}`,
      ).not.toBe('alive');
      const { code, signal } = result as { code: number | null; signal: NodeJS.Signals | null };
      expect(
        code !== 0 || signal !== null,
        `exit code ${String(code)} signal ${String(signal)}`,
      ).toBe(true);
      expect(existsSync(path.join(userData, 'playlist.json'))).toBe(false);
    } finally {
      await killTree(run.child, run.exit);
    }
  });
});
