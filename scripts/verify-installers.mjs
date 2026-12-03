// Installer-level verification of the shipped artifacts in dist/ (PK-5), for the platform this script runs on.
// It installs or unpacks each real installer into a temporary directory, runs the static packaged checks against the
// installed layout, starts the installed application with an isolated --user-data-dir and asserts that it stays alive and
// writes Chromium profile files, then cleans up. It never publishes anything and needs no network or secrets.
// Usage: node scripts/verify-installers.mjs [--dist dist]
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDemoResources, findSecrets } from './installer-checks.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argIndex = process.argv.indexOf('--dist');
const dist = path.resolve(root, argIndex > 0 ? (process.argv[argIndex + 1] ?? 'dist') : 'dist');
const results = [];

function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : `: ${detail}`}`);
}

function find(pattern) {
  const hit = readdirSync(dist).filter((f) => pattern.test(f));
  if (hit.length !== 1)
    throw new Error(`expected exactly one ${pattern} in ${dist}, found ${hit.length}`);
  return path.join(dist, hit[0]);
}

function run(cmd, args, options = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', ...options });
  if (r.status !== 0) {
    throw new Error(`${cmd} ${args.join(' ')} exited ${String(r.status)}: ${r.stderr || r.stdout}`);
  }
  return r.stdout;
}

/** Static packaged suite (fuses, contents, ASAR integrity metadata, icon, harness flag) against an installed layout. */
function staticSuite(exe) {
  const grep = 'static package contents|license notices|ASAR integrity metadata and icons';
  const cli = path.join(root, 'node_modules', '@playwright', 'test', 'cli.js');
  const args = [cli, 'test', '-c', 'playwright.packaged.config.ts', '--grep', grep];
  const [cmd, rest] =
    process.platform === 'linux' && process.env.DISPLAY === undefined
      ? ['xvfb-run', ['--auto-servernum', process.execPath, ...args]]
      : [process.execPath, args];
  const r = spawnSync(cmd, rest, {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      NECROAMP_PACKAGED_EXE: exe,
      NECROAMP_PW_OUTPUT_DIR: path.join(tmpdir(), 'necroamp-installer-pw'),
    },
  });
  return { ok: r.status === 0, output: `${r.stdout}\n${r.stderr}` };
}

const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
/** Walks a directory and returns every path relative to it (files and directories, not following symlinks). */
function walk(dir, base = dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    out.push(path.relative(base, full).split(path.sep).join('/'));
    if (entry.isDirectory()) walk(full, base, out);
  }
  return out;
}
const BANNED_SEGMENTS = new Set([
  'tests',
  'fixtures',
  'docs',
  '.agents',
  '.kiro',
  '.worktrees',
  'wasm-media-encoders',
  'axe-core',
]);
/**
 * Test-only and internal-resource exclusion plus license and skin record checks on an installed or unpacked layout:
 * no test, fixture, docs, agent or source-map paths anywhere on disk, no test-only dependency or harness flag inside
 * app.asar, and LICENSE, THIRD_PARTY_NOTICES.md and the skin license records present in resources.
 */
function checkContents(label, appRoot, resourcesDir) {
  const paths = walk(appRoot);
  const offenders = paths.filter(
    (p) => p.endsWith('.map') || p.split('/').some((segment) => BANNED_SEGMENTS.has(segment)),
  );
  record(
    label +
      ': no test, fixture, docs, agent or source-map paths on disk (' +
      paths.length +
      ' entries scanned)',
    offenders.length === 0,
    offenders.slice(0, 10).join(', '),
  );
  const asar = readFileSync(path.join(resourcesDir, 'app.asar')).toString('latin1');
  const banned = [
    'wasm-media-encoders',
    'axe-core',
    'tests/fixtures',
    '.agents/',
    '.kiro/',
    '.worktrees',
  ];
  const found = banned.filter((n) => asar.includes(n));
  if (/"necroampTestHarness"\s*:\s*true/.test(asar)) found.push('necroampTestHarness: true');
  record(
    label + ': app.asar has no test-only dependency, internal path or harness flag',
    found.length === 0,
    found.join(', '),
  );
  // Demo music (FEAT-002/003): resources/demo-music must hold the manifest, the licence documents and all tracks, and every
  // track must still match the SHA-256 recorded in docs/demo-music/provenance.json. Fails when anything is missing or altered.
  const provenance = JSON.parse(
    readFileSync(path.join(root, 'docs', 'demo-music', 'provenance.json'), 'utf8'),
  );
  const demoProblems = checkDemoResources(path.join(resourcesDir, 'demo-music'), provenance);
  record(
    label +
      ': resources/demo-music has the manifest, LICENSES.md and ' +
      provenance.tracks.length +
      ' unaltered tracks',
    demoProblems.length === 0,
    demoProblems.slice(0, 5).join('; '),
  );
  // Secret absence: no private key, GitHub token or client secret assignment in app.asar or in the unpacked build output.
  const leaks = findSecrets(asar);
  const outDir = path.join(root, 'out');
  if (existsSync(outDir)) {
    for (const rel of walk(outDir).filter((p) => /\.(js|cjs|mjs|css|html|json|map)$/.test(p))) {
      for (const name of findSecrets(readFileSync(path.join(outDir, rel), 'utf8'))) {
        leaks.push(`${name} in out/${rel}`);
      }
    }
  }
  record(
    label + ': no client secret, private key or token pattern in app.asar or out/',
    leaks.length === 0,
    leaks.join(', '),
  );
  const needed = [
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'skins/morgul-revenant/LICENSE-ASSETS.md',
    'skins/morgul-revenant/PROVENANCE.md',
    'skins/analog-1984/LICENSE-ASSETS.md',
    'skins/biomechanical-nightmare/LICENSE-ASSETS.md',
    'skins/necrotic-laboratory/LICENSE-ASSETS.md',
  ];
  const missing = needed.filter((n) => !existsSync(path.join(resourcesDir, n)));
  record(
    label + ': resources carry the license notices and skin license records',
    missing.length === 0,
    missing.join(', '),
  );
}
/** Icon files bundled by the repository (resources/icons/*.png and resources/icon.png) keyed by SHA-256. */
function repoIconHashes() {
  const dir = path.join(root, 'resources', 'icons');
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.png'))
    .map((f) => path.join(dir, f));
  files.push(path.join(root, 'resources', 'icon.png'));
  return new Set(files.map(sha256));
}
function parseDesktopIcon(desktopFile) {
  return /^Icon=(.+)$/m.exec(readFileSync(desktopFile, 'utf8'))?.[1]?.trim();
}
function killTree(child) {
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
  } else {
    child.kill('SIGKILL');
  }
}

/** Starts the application, requires it to stay alive for five seconds and to have written Chromium profile files. */
async function liveness(exe, extraArgs = []) {
  const userData = mkdtempSync(path.join(tmpdir(), 'necroamp-live-'));
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  const child = spawn(exe, [`--user-data-dir=${userData}`, ...extraArgs], { env, stdio: 'ignore' });
  let exited = null;
  child.once('exit', (code, signal) => (exited = { code, signal }));
  // A cold start (portable self-extraction, first Chromium run) can take well over five seconds: wait up to 45 s for the
  // profile to appear, then require the process to stay alive for five more seconds.
  const profileFiles = () => (existsSync(userData) ? readdirSync(userData) : []);
  for (let i = 0; i < 45 && exited === null && profileFiles().length === 0; i += 1) {
    await new Promise((r) => setTimeout(r, 1_000));
  }
  if (exited === null) await new Promise((r) => setTimeout(r, 5_000));
  const alive = exited === null;
  const files = profileFiles();
  killTree(child);
  await new Promise((r) => setTimeout(r, 1_500));
  rmSync(userData, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  return {
    ok: alive && files.length > 0,
    detail: alive
      ? `alive 5 s after the profile appeared, profile entries: ${files.length}`
      : `exited early ${JSON.stringify(exited)}`,
  };
}

async function checkInstalled(label, exe, extraArgs = []) {
  if (process.platform === 'darwin') {
    const contents = path.dirname(path.dirname(exe));
    checkContents(label, path.dirname(contents), path.join(contents, 'Resources'));
  } else {
    checkContents(label, path.dirname(exe), path.join(path.dirname(exe), 'resources'));
  }
  const s = staticSuite(exe);
  record(
    `${label}: static packaged suite on the installed layout`,
    s.ok,
    s.ok ? '' : s.output.slice(-1500),
  );
  const l = await liveness(exe, extraArgs);
  record(`${label}: installed app starts, stays alive and writes its profile`, l.ok, l.detail);
}

async function windows() {
  const setup = find(/^NecroAmp-Setup-.*-win-x64\.exe$/);
  const portable = find(/^NecroAmp-.*-win-x64-portable\.exe$/);
  const installDir = path.join(mkdtempSync(path.join(tmpdir(), 'necroamp-inst-')), 'NecroAmp');
  // NSIS: /S silent, /D must be last and unquoted.
  const install = spawnSync(setup, ['/S', `/D=${installDir}`], {
    encoding: 'utf8',
    windowsVerbatimArguments: true,
  });
  const exe = path.join(installDir, 'NecroAmp.exe');
  for (let i = 0; i < 60 && !existsSync(path.join(installDir, 'resources', 'app.asar')); i += 1) {
    await new Promise((r) => setTimeout(r, 1_000));
  }
  record(
    'NSIS: silent install produced NecroAmp.exe and resources/app.asar',
    existsSync(exe) && existsSync(path.join(installDir, 'resources', 'app.asar')),
    `installer exit ${String(install.status)}`,
  );
  if (existsSync(exe)) {
    await checkInstalled('NSIS', exe);
    const uninstaller = path.join(installDir, 'Uninstall NecroAmp.exe');
    record('NSIS: uninstaller present', existsSync(uninstaller));
    if (existsSync(uninstaller)) {
      // The NSIS uninstaller copies itself to a temp directory and returns at once; /_?= keeps it in place and waits.
      spawnSync(uninstaller, ['/S', `_?=${installDir}`], { windowsVerbatimArguments: true });
      for (let i = 0; i < 30 && existsSync(exe); i += 1)
        await new Promise((r) => setTimeout(r, 1_000));
      record('NSIS: silent uninstall removed NecroAmp.exe', !existsSync(exe));
    }
  }
  rmSync(path.dirname(installDir), {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 300,
  });
  // Portable: the exe self-extracts and launches the app; liveness only (its layout is not on disk beforehand).
  const l = await liveness(portable);
  record('portable: exe starts, stays alive and writes its profile', l.ok, l.detail);
}

async function linux() {
  const deb = find(/\.deb$/);
  const appImage = find(/\.AppImage$/);
  const work = mkdtempSync(path.join(tmpdir(), 'necroamp-linux-'));
  const info = run('dpkg-deb', ['-I', deb]);
  record(
    'DEB: control fields',
    /Package: necroamp/i.test(info) && /Architecture: amd64/.test(info) && /Version: /.test(info),
    info
      .split('\n')
      .filter((l) => /^ (Package|Version|Architecture|Maintainer):/.test(l))
      .join(' | '),
  );
  const debRoot = path.join(work, 'deb');
  mkdirSync(debRoot);
  run('dpkg-deb', ['-x', deb, debRoot]);
  const files = run('dpkg-deb', ['-c', deb]);
  record(
    'DEB: installs desktop entry and application icons',
    /\/usr\/share\/applications\/.*\.desktop/.test(files) &&
      /\/usr\/share\/icons\/hicolor\/.*\/apps\/.*\.png/.test(files),
  );
  const debIcons = walk(path.join(debRoot, 'usr', 'share', 'icons', 'hicolor')).filter((p) =>
    p.endsWith('.png'),
  );
  const desktops = walk(path.join(debRoot, 'usr', 'share', 'applications')).filter((p) =>
    p.endsWith('.desktop'),
  );
  const iconName =
    desktops.length === 1
      ? parseDesktopIcon(path.join(debRoot, 'usr', 'share', 'applications', desktops[0]))
      : undefined;
  const ours = repoIconHashes();
  const debIconHashes = debIcons.map((p) =>
    sha256(path.join(debRoot, 'usr', 'share', 'icons', 'hicolor', p)),
  );
  record(
    'DEB: .desktop Icon= names a hicolor icon and the icons are the repository icons, not stock Electron',
    iconName !== undefined &&
      debIcons.some((p) => path.basename(p, '.png') === iconName) &&
      debIconHashes.length > 0 &&
      debIconHashes.every((h) => ours.has(h)),
    'Icon=' +
      String(iconName) +
      ', ' +
      debIcons.length +
      ' hicolor PNGs, matching repository icons: ' +
      debIconHashes.filter((h) => ours.has(h)).length,
  );
  const debExe = path.join(debRoot, 'opt', 'NecroAmp', 'necroamp');
  record(
    'DEB: payload contains necroamp and resources/app.asar',
    existsSync(debExe) &&
      existsSync(path.join(debRoot, 'opt', 'NecroAmp', 'resources', 'app.asar')),
  );
  if (existsSync(debExe)) await checkInstalled('DEB', debExe);
  const appDir = path.join(work, 'appimage');
  mkdirSync(appDir);
  spawnSync('chmod', ['+x', appImage]);
  run(appImage, ['--appimage-extract'], { cwd: appDir });
  const aiExe = path.join(appDir, 'squashfs-root', 'necroamp');
  record(
    'AppImage: extracted payload contains necroamp, app.asar and an icon',
    existsSync(aiExe) &&
      existsSync(path.join(appDir, 'squashfs-root', 'resources', 'app.asar')) &&
      readdirSync(path.join(appDir, 'squashfs-root')).some((f) => /\.(png|svg)$/.test(f)),
  );
  const aiIcons = readdirSync(path.join(appDir, 'squashfs-root')).filter((f) => f.endsWith('.png'));
  const aiOurs = repoIconHashes();
  record(
    'AppImage: top-level icon is a repository icon, not stock Electron',
    aiIcons.length > 0 &&
      aiIcons.every((f) => aiOurs.has(sha256(path.join(appDir, 'squashfs-root', f)))),
    aiIcons.join(', '),
  );
  if (existsSync(aiExe)) await checkInstalled('AppImage', aiExe);
  rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}

async function macos() {
  const dmg = find(/\.dmg$/);
  const work = mkdtempSync(path.join(tmpdir(), 'necroamp-mac-'));
  const mount = path.join(work, 'mnt');
  mkdirSync(mount);
  run('hdiutil', ['attach', '-nobrowse', '-readonly', '-mountpoint', mount, dmg]);
  try {
    const app = readdirSync(mount).find((f) => f.endsWith('.app'));
    record('DMG: contains NecroAmp.app', app === 'NecroAmp.app', readdirSync(mount).join(', '));
    if (app !== undefined) {
      const copy = path.join(work, 'NecroAmp.app');
      run('ditto', [path.join(mount, app), copy]);
      const exe = path.join(copy, 'Contents', 'MacOS', 'NecroAmp');
      record(
        'DMG: app bundle has the executable and Contents/Resources/app.asar',
        statSync(exe).isFile() && existsSync(path.join(copy, 'Contents', 'Resources', 'app.asar')),
      );
      await checkInstalled('DMG', exe);
    }
  } finally {
    spawnSync('hdiutil', ['detach', mount, '-force']);
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  }
}

try {
  if (process.platform === 'win32') await windows();
  else if (process.platform === 'linux') await linux();
  else if (process.platform === 'darwin') await macos();
  else throw new Error(`unsupported platform ${process.platform}`);
} catch (error) {
  record('verify-installers', false, error instanceof Error ? error.message : String(error));
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} installer checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
