/* global document -- referenced only inside page.evaluate callbacks run in the renderer */
// Manual, human-in-the-loop validation driver for the real GitHub Device Authorization Flow.
// NOT part of any automated suite: it talks to the real github.com and needs a human to authorize on GitHub.
// It never reads, stores or prints a token, device code or Authorization header. The user code is printed once
// to stdout (a short-lived, non-secret code the human must type) and is masked in every saved screenshot.
//
// Usage (from the repo root, build first with "pnpm.cmd exec electron-vite build" for dev mode):
//   node tests/manual/github-device-flow.mjs <dev|packaged> <stage> [key=value ...]
// Stages: status | signin | browse | logout | revoked
// Environment: NECROAMP_VAL_PROFILE (profile dir), NECROAMP_VAL_EXE (packaged exe), NECROAMP_VAL_SHOTS (screenshot dir)
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { _electron as electron, chromium } from '@playwright/test';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');
const [mode, stage, ...rest] = process.argv.slice(2);
const args = Object.fromEntries(
  rest.map((kv) => [kv.split('=')[0], kv.slice(kv.indexOf('=') + 1)]),
);
if (!['dev', 'packaged'].includes(mode) || stage === undefined) {
  console.error(
    'usage: github-device-flow.mjs <dev|packaged> <status|signin|browse|logout|revoked> [k=v]',
  );
  process.exit(2);
}
const PROFILE = process.env.NECROAMP_VAL_PROFILE ?? path.join(tmpdir(), 'necroamp-ghval', mode);
const SHOTS =
  process.env.NECROAMP_VAL_SHOTS ??
  path.join(REPO_ROOT, 'docs', 'testing', 'screenshots', 'github-app');
const EXE = process.env.NECROAMP_VAL_EXE ?? '';
const USER_DATA = path.join(PROFILE, 'user-data');
const CRED_FILE = path.join(USER_DATA, 'github-credential.bin');
mkdirSync(USER_DATA, { recursive: true });
mkdirSync(SHOTS, { recursive: true });

// Patterns for credentials. A hit is reported as a count, never the matched text.
const SECRET_RE =
  /gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{20,}|\bBearer\s+[A-Za-z0-9._-]{8,}|authorization\s*[:=]/gi;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = (label, value) => console.log(`${label} ${JSON.stringify(value)}`);

const logs = [];
const consoleLines = [];

async function launch() {
  const env = { ...process.env };
  for (const k of [
    'NECROAMP_GITHUB_CLIENT_ID',
    'ELECTRON_RENDERER_URL',
    'ELECTRON_RUN_AS_NODE',
    'NECROAMP_E2E_USER_DATA',
  ])
    delete env[k];
  const collect = (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) if (line !== '') logs.push(line);
  };
  if (mode === 'dev') {
    env.NECROAMP_E2E_USER_DATA = USER_DATA;
    const app = await electron.launch({ args: [REPO_ROOT], cwd: REPO_ROOT, env });
    const child = app.process();
    child.stdout?.on('data', collect);
    child.stderr?.on('data', collect);
    const page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');
    return {
      page,
      async close() {
        await Promise.race([app.close().catch(() => undefined), sleep(8000)]);
        if (child.exitCode === null) child.kill('SIGKILL');
      },
    };
  }
  if (!existsSync(EXE))
    throw new Error('NECROAMP_VAL_EXE does not point to the packaged executable');
  const child = spawn(EXE, [`--user-data-dir=${USER_DATA}`, '--remote-debugging-port=0'], {
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const exited = new Promise((r) => child.once('exit', r));
  const ws = await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('no DevTools endpoint')), 30000);
    const onData = (chunk) => {
      collect(chunk);
      const m = /DevTools listening on (ws:\/\/\S+)/.exec(chunk.toString());
      if (m) {
        clearTimeout(t);
        resolve(m[1]);
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
  });
  let browser;
  for (let i = 0; browser === undefined; i += 1) {
    try {
      browser = await chromium.connectOverCDP(ws);
    } catch (e) {
      if (i > 10) throw e;
      await sleep(300);
    }
  }
  const ctx = browser.contexts()[0];
  const page = ctx.pages()[0] ?? (await ctx.waitForEvent('page'));
  await page.waitForLoadState('domcontentloaded');
  return {
    page,
    async close() {
      await Promise.race([browser.close().catch(() => undefined), sleep(3000)]);
      if (child.exitCode === null) {
        child.kill();
        await Promise.race([exited, sleep(5000)]);
      }
      if (child.exitCode === null) {
        spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
        await exited;
      }
    },
  };
}

async function openNecroGit(page) {
  page.on('console', (m) => consoleLines.push(m.text()));
  await page.locator('[data-part="necrogit-toggle"]').click();
  await page.locator('[data-part="necrogit"]').waitFor();
  await page.locator('[data-part="necrogit-auth"]').waitFor({ timeout: 20000 });
}
const authStatus = (page) =>
  page.locator('[data-part="necrogit-auth"]').getAttribute('data-status');

async function waitStatus(page, wanted, timeoutMs) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const s = await authStatus(page);
    if (wanted.includes(s)) return s;
    await sleep(1500);
  }
  return `timeout(last=${await authStatus(page)})`;
}

/** Ciphertext-only check. Reports booleans and the size, never content. */
function credentialFileReport(expectLogin) {
  if (!existsSync(CRED_FILE)) return { exists: false, tmpLeftover: existsSync(`${CRED_FILE}.tmp`) };
  const buf = readFileSync(CRED_FILE);
  const latin = buf.toString('latin1');
  let isJson = true;
  try {
    JSON.parse(buf.toString('utf8'));
  } catch {
    isJson = false;
  }
  return {
    exists: true,
    bytes: statSync(CRED_FILE).size,
    parsesAsJson: isJson,
    containsTokenPrefix: /gh[pousr]_|github_pat_/.test(latin),
    containsJsonKeys: /"token"|"login"|"expiresAt"/.test(latin),
    containsLogin: expectLogin ? latin.includes(expectLogin) : 'not-checked',
    printableRatio: Number((buf.filter((b) => b >= 32 && b < 127).length / buf.length).toFixed(2)),
    tmpLeftover: existsSync(`${CRED_FILE}.tmp`),
  };
}

async function secretScan(page) {
  const text = await page.evaluate(() => document.documentElement.outerHTML);
  const storage = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
  );
  const count = (s) => (s.match(SECRET_RE) ?? []).length;
  return {
    domHits: count(text),
    storageHits: count(storage),
    mainProcessLogHits: count(logs.join('\n')),
    rendererConsoleHits: count(consoleLines.join('\n')),
    mainLogLines: logs.length,
  };
}

async function shot(page, name, maskParts = []) {
  const mask = maskParts.map((p) => page.locator(`[data-part="${p}"]`));
  await page.screenshot({
    path: path.join(SHOTS, `${mode}-${name}.png`),
    mask,
    maskColor: '#444444',
  });
}

async function rateLimitText(page) {
  const t = await page.evaluate(() => document.body.innerText);
  const m = /(\d+) of (\d+) GitHub requests left/.exec(t);
  return m ? { remaining: Number(m[1]), limit: Number(m[2]) } : null;
}

async function openRepo(page, slug) {
  await page.reload();
  await page.waitForLoadState('domcontentloaded');
  await openNecroGit(page);
  await waitStatus(page, ['signedIn', 'signedOut', 'expired', 'unavailable', 'pending'], 20000);
  const status = await authStatus(page);
  const tab = page.getByRole('button', { name: 'Repositories' });
  if (await tab.isVisible()) await tab.click();
  const change = page.getByRole('button', { name: 'Change repository' });
  if (await change.isVisible()) await change.click();
  await page.getByLabel('Open repository (owner/name or GitHub address)').fill(slug);
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  const meta = page.locator('[data-part="necrogit-meta"]');
  const alert = page.locator(
    '[data-part="necrogit-explorer"] [role="alert"], [data-part="necrogit-explorer"] [data-state="error"]',
  );
  const winner = await Promise.race([
    meta.waitFor({ timeout: 25000 }).then(() => 'meta'),
    alert
      .first()
      .waitFor({ timeout: 25000 })
      .then(() => 'error'),
  ]).catch(() => 'timeout');
  return { status, winner };
}

async function observeActions(page) {
  const atab = page.getByRole('button', { name: 'Actions', exact: true });
  if (await atab.isVisible()) await atab.click();
  const root = page.locator('[data-part="necrogit-actions"]');
  await root.waitFor();
  await sleep(6000);
  const runs = await root
    .locator('[data-part="necrogit-run"]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-status')));
  const text = (await root.innerText()).replace(/\s+/g, ' ').slice(0, 160);
  return {
    runCount: runs.length,
    categories: [...new Set(runs)],
    panelTextHead: runs.length === 0 ? text : undefined,
  };
}

const result = { mode, stage, at: 'run' };
const app = await launch();
const { page } = app;
try {
  await openNecroGit(page);
  const initial = await waitStatus(
    page,
    ['signedIn', 'signedOut', 'expired', 'unavailable', 'pending'],
    20000,
  );
  result.initialAuthStatus = initial;
  result.rateLimitBefore = await rateLimitText(page);

  if (stage === 'status') {
    await shot(page, 'status', ['necrogit-login']);
    result.credFile = credentialFileReport();
  } else if (stage === 'signin') {
    if (initial !== 'signedOut')
      throw new Error(`expected signedOut before sign-in, got ${initial}`);
    await page.locator('[data-part="necrogit-sign-in"]').click();
    await page.locator('[data-part="necrogit-device-code"]').waitFor({ timeout: 30000 });
    const uri = await page.locator('[data-part="necrogit-device-uri"]').innerText();
    const code = await page.locator('[data-part="necrogit-device-code"]').innerText();
    await shot(page, 'device-prompt-code-masked', ['necrogit-device-code']);
    console.log(`PAUSE_PROMPT uri=${uri} usercode=${code}`);
    result.verificationUri = uri;
    const final = await waitStatus(page, ['signedIn', 'signedOut', 'expired'], 14 * 60 * 1000);
    result.afterAuthorize = final;
    if (final === 'signedIn') {
      result.persistenceNoteShown = await page.getByText(/session only|this session/i).count();
      await shot(page, 'signed-in', ['necrogit-login']);
      const login = (await page.locator('[data-part="necrogit-login"]').innerText())
        .replace(/^Signed in as\s*/i, '')
        .trim();
      await sleep(1500);
      result.credFile = credentialFileReport(login);
    } else {
      result.authAlert = await page.locator('[data-part="necrogit-auth"]').innerText();
    }
  } else if (stage === 'browse') {
    result.credFileBefore = credentialFileReport();
    result.repos = {};
    for (const key of ['public', 'private']) {
      const slug = args[key];
      if (!slug) continue;
      const r = await openRepo(page, slug);
      const entry = { authStatus: r.status, outcome: r.winner };
      if (r.winner === 'meta') {
        entry.treeEntries = await page
          .locator(
            '[data-part="necrogit-explorer"] [role="treeitem"], [data-part="necrogit-explorer"] [role="tree"] li',
          )
          .count();
        entry.metaMentionsPrivate = /private/i.test(
          await page.locator('[data-part="necrogit-meta"]').innerText(),
        );
        if (key === 'public') await shot(page, 'repo-public', ['necrogit-login']);
      } else {
        entry.explorerText = (await page.locator('[data-part="necrogit-explorer"]').innerText())
          .replace(/\s+/g, ' ')
          .slice(0, 220);
      }
      if (args.actions === key) entry.actions = await observeActions(page);
      if (key === 'public' && entry.actions) await shot(page, 'actions-public', ['necrogit-login']);
      result.repos[key] = entry;
      result.repos[key].rateLimit = await rateLimitText(page);
    }
    if (args.mine === '1') {
      const change = page.getByRole('button', { name: 'Change repository' });
      if (await change.isVisible()) await change.click();
      const mineBtn = page.getByRole('button', { name: /my repositories|mine/i });
      result.mineButtonVisible = await mineBtn.isVisible();
      if (result.mineButtonVisible) {
        await mineBtn.click();
        await sleep(6000);
        result.mineListItems = await page
          .locator('[data-part="necrogit-chooser"] ul[aria-label] li')
          .count();
      }
    }
    result.credFileAfter = credentialFileReport();
  } else if (stage === 'logout') {
    if (initial !== 'signedIn') throw new Error(`expected signedIn before logout, got ${initial}`);
    result.credFileBefore = credentialFileReport();
    await page.locator('[data-part="necrogit-sign-out"]').click();
    result.afterLogout = await waitStatus(page, ['signedOut'], 20000);
    await sleep(1000);
    result.credFileAfter = credentialFileReport();
    await shot(page, 'signed-out', ['necrogit-login']);
    if (args.private) {
      const r = await openRepo(page, args.private);
      result.privateWhileSignedOut = {
        outcome: r.winner,
        text: (await page.locator('[data-part="necrogit-explorer"]').innerText())
          .replace(/\s+/g, ' ')
          .slice(0, 200)
          .replaceAll(args.private, '<private-repo>'),
      };
    }
  } else if (stage === 'revoked') {
    // Human has revoked the authorization on GitHub. Observe how the app copes.
    result.credFileBefore = credentialFileReport();
    const slug = args.public;
    if (slug) {
      const r = await openRepo(page, slug);
      result.publicAfterRevoke = { authStatus: r.status, outcome: r.winner };
      const actions = args.actions === 'public' ? await observeActions(page) : undefined;
      if (actions) result.publicAfterRevoke.actions = actions;
      result.authStatusAfterCall = await authStatus(page);
      result.noticeText =
        (await page.locator('[data-part="necrogit"]').innerText())
          .replace(/\s+/g, ' ')
          .match(/[^.]*expired[^.]*\./i)?.[0] ?? null;
    }
    if (args.private) {
      const r = await openRepo(page, args.private);
      result.privateAfterRevoke = { authStatus: r.status, outcome: r.winner };
      result.authStatusAfterPrivate = await authStatus(page);
    }
    await shot(page, 'after-revocation', ['necrogit-login']);
    result.credFileAfter = credentialFileReport();
  }
  result.secretScan = await secretScan(page);
} catch (e) {
  result.error = String(e?.message ?? e).split('\n')[0];
  try {
    await shot(page, `error-${stage}`, ['necrogit-login', 'necrogit-device-code']);
  } catch {
    /* ignore */
  }
} finally {
  await app.close();
}
out('RESULT', result);
