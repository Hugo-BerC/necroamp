import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import {
  binaryFileFixture,
  branchesFixture,
  fileFixture,
  repoFixture,
  rootDirFixture,
  runsFixture,
  searchFixture,
  workflowsFixture,
} from '../../src/main/github/__fixtures__/fake-fetch-data';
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

// NecroGit end to end against MOCKED GitHub. No real network, token or account is used.
// Mechanism: a loopback HTTP server plays GitHub, and the `necrogit-net` session redirects
// api.github.com to it with `webRequest.onBeforeRequest`. No production code path is changed.
// Opt-in screenshots: NECROAMP_CAPTURE_SCREENSHOTS=1.

const CAPTURE = process.env['NECROAMP_CAPTURE_SCREENSHOTS'] === '1';
const SHOT_DIR = path.join(REPO_ROOT, 'docs', 'testing', 'screenshots', 'necrogit');
const README_TEXT =
  '# Spectral Amp\n\nHello <script>alert(1)</script> [site](https://example.com)\n';

interface MockGithub {
  readonly server: Server;
  readonly port: number;
  readonly requests: string[];
}

function reply(
  res: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): void {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'x-ratelimit-limit': '60',
    'x-ratelimit-remaining': '59',
    'x-ratelimit-reset': '2000000000',
    'x-ratelimit-resource': 'core',
    'access-control-allow-origin': '*',
    ...headers,
  });
  res.end(JSON.stringify(body));
}

async function startMock(mode: 'ok' | 'rate-limited' = 'ok'): Promise<MockGithub> {
  const requests: string[] = [];
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    requests.push(`${req.method ?? ''} ${url.pathname}`);
    if (req.headers['authorization'] !== undefined) {
      reply(res, 500, { message: 'unexpected credential' });
      return;
    }
    if (mode === 'rate-limited') {
      reply(
        res,
        403,
        { message: 'API rate limit exceeded' },
        { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '2000000000' },
      );
      return;
    }
    const p = url.pathname;
    if (p === '/search/repositories') reply(res, 200, searchFixture);
    else if (p === '/repos/necro-test/spectral-amp') reply(res, 200, repoFixture);
    else if (p === '/repos/necro-test/spectral-amp/branches') reply(res, 200, branchesFixture);
    else if (p === '/repos/necro-test/spectral-amp/contents') reply(res, 200, rootDirFixture);
    else if (p === '/repos/necro-test/spectral-amp/readme')
      reply(res, 200, fileFixture('README.md', README_TEXT));
    else if (p === '/repos/necro-test/spectral-amp/contents/README.md')
      reply(res, 200, fileFixture('README.md', README_TEXT));
    else if (p === '/repos/necro-test/spectral-amp/contents/package.json')
      reply(res, 200, fileFixture('package.json', '{\n  "name": "spectral-amp"\n}\n'));
    else if (p === '/repos/necro-test/spectral-amp/contents/logo.png')
      reply(res, 200, binaryFileFixture);
    else if (p === '/repos/necro-test/spectral-amp/contents/src')
      reply(res, 200, [{ type: 'dir', name: 'audio', path: 'src/audio', sha: 'a1', size: 0 }]);
    else if (p === '/repos/necro-test/spectral-amp/contents/src/audio')
      reply(res, 200, [fileFixture('src/audio/nested-engine.ts', NESTED_SOURCE)]);
    else if (p === '/repos/necro-test/spectral-amp/contents/src/audio/nested-engine.ts')
      reply(res, 200, fileFixture('src/audio/nested-engine.ts', NESTED_SOURCE));
    else if (p === '/repos/necro-test/spectral-amp/actions/workflows')
      reply(res, 200, workflowsFixture);
    else if (p.startsWith('/repos/necro-test/spectral-amp/actions/')) reply(res, 200, runsFixture);
    else reply(res, 404, { message: 'Not Found' });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { server, port: (server.address() as AddressInfo).port, requests };
}

async function redirectGithub(app: ElectronApplication, port: number): Promise<void> {
  // The production transport calls `session.fetch` with `redirect: 'manual'`, which cancels
  // webRequest redirects. Wrapping `fetch` on the same session object reroutes only the host.
  await app.evaluate(({ session }, p) => {
    const ses = session.fromPartition('necrogit-net');
    const original = ses.fetch.bind(ses);
    ses.fetch = ((input: string, init?: Record<string, unknown>) => {
      const u = new URL(input);
      if (u.hostname !== 'api.github.com') return Promise.reject(new TypeError('blocked'));
      return original(`http://127.0.0.1:${String(p)}${u.pathname}${u.search}`, init);
    }) as typeof ses.fetch;
  }, port);
}
const NESTED_SOURCE = 'export const nestedMarker = 42;\n';
let files: AudioFiles;
let mock: MockGithub | null = null;

test.beforeAll(() => {
  files = writeAudioFiles();
});
test.afterAll(() => {
  removeAudioFiles(files);
});
test.afterEach(async () => {
  // The app is still running here and Chromium can hold a keep-alive or in-flight socket to the
  // mock, which close() would wait for until the hook times out. Drop the sockets first.
  if (mock !== null) {
    const { server } = mock;
    const closed = new Promise<void>((resolve) => server.close(() => resolve()));
    server.closeAllConnections();
    await closed;
  }
  mock = null;
});

async function startPlayback(app: ElectronApplication, page: Page) {
  await stubDialog(app, files.tracks);
  await page.getByRole('button', { name: 'Add files', exact: true }).click();
  await expect(page.locator('[data-part="playlist-count"]')).toHaveText('3 tracks');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
}

async function openRepo(page: Page): Promise<void> {
  await page.locator('[data-part="necrogit-toggle"]').click();
  await page
    .getByLabel('Open repository (owner/name or GitHub address)')
    .fill('necro-test/spectral-amp');
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page.locator('[data-part="necrogit-repo"]')).toBeVisible();
}

test.describe('NecroGit (mocked GitHub)', () => {
  test('browses a repository, reads files, shows runs and keeps playback', async ({
    app,
    page,
  }) => {
    mock = await startMock();
    await redirectGithub(app, mock.port);
    await waitForSkin(page, 'foundation');
    await startPlayback(app, page);

    await openRepo(page);
    await expect(page.getByText('package.json').first()).toBeVisible();
    await page.getByText('package.json').first().click();
    await expect(page.getByText('spectral-amp').first()).toBeVisible();

    // README: script text stays inert text, no script element is created.
    await page.getByText('README.md').first().click();
    expect(await page.locator('script', { hasText: 'alert(1)' }).count()).toBe(0);

    for (const label of ['Queued', 'In progress', 'Success', 'Failed', 'Cancelled']) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }

    // Close NecroGit: the player is back and still playing.
    await page.getByRole('button', { name: 'Close NecroGit' }).click();
    await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
    // No Authorization header ever reached the mock (anonymous browsing).
    expect(mock.requests.length).toBeGreaterThan(0);
  });

  test('expands nested directories and opens a nested source file', async ({ app, page }) => {
    mock = await startMock();
    await redirectGithub(app, mock.port);
    await waitForSkin(page, 'foundation');
    await openRepo(page);
    await page.getByText('src', { exact: true }).first().click();
    await page.getByText('audio', { exact: true }).first().click();
    await page.getByText('nested-engine.ts', { exact: true }).first().click();
    await expect(page.getByText('nestedMarker').first()).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('skin switch keeps playback and GitHub navigation', async ({ app, page }) => {
    mock = await startMock();
    await redirectGithub(app, mock.port);
    await waitForSkin(page, 'foundation');
    await startPlayback(app, page);
    await openRepo(page);
    await switchSkinViaMenu(page, 'morgul-revenant');
    await expect(page.locator('[data-part="necrogit-repo"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  });

  test('shows a rate-limit state instead of crashing', async ({ app, page }) => {
    mock = await startMock('rate-limited');
    await redirectGithub(app, mock.port);
    await waitForSkin(page, 'foundation');
    await page.locator('[data-part="necrogit-toggle"]').click();
    await page
      .getByLabel('Open repository (owner/name or GitHub address)')
      .fill('necro-test/spectral-amp');
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    await expect(page.getByText(/rate limit/i).first()).toBeVisible();
  });

  test('offline: a blocked network shows the offline message', async ({ app, page }) => {
    await waitForSkin(page, 'foundation');
    await app.evaluate(({ session }) => {
      const ses = session.fromPartition('necrogit-net');
      ses.webRequest.onBeforeRequest({ urls: ['https://api.github.com/*'] }, (_d, cb) => {
        cb({ cancel: true });
      });
    });
    await page.locator('[data-part="necrogit-toggle"]').click();
    await page
      .getByLabel('Open repository (owner/name or GitHub address)')
      .fill('necro-test/spectral-amp');
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    await expect(page.getByText(/cannot be reached/i).first()).toBeVisible();
  });
});

test.describe('NecroGit screenshots (opt-in)', () => {
  test.skip(!CAPTURE, 'Set NECROAMP_CAPTURE_SCREENSHOTS=1 to capture screenshots.');
  for (const id of SKIN_IDS) {
    test(`${id}: workspace and actions`, async ({ app, page }) => {
      mock = await startMock();
      await redirectGithub(app, mock.port);
      await waitForSkin(page, 'foundation');
      await startPlayback(app, page);
      if (id !== 'foundation') await switchSkinViaMenu(page, id);
      await setWindowSize(app, 1100, 700);
      await openRepo(page);
      await page.getByText('package.json').first().click();
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(SHOT_DIR, `${id}-viewer.png`) });
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(SHOT_DIR, `${id}-actions.png`) });
    });
  }
});
