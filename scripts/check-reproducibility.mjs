// Measures build reproducibility: builds the app twice from the same checkout (electron-vite build, then
// electron-builder --dir for the current platform) and compares SHA-256 of the build output (out/), of app.asar and of
// every file in the unpacked application directory. It claims nothing about installers (NSIS, DMG, AppImage, DEB), which
// it does not build. Needs "pnpm install" first. Writes only to out/ and two temporary directories under dist-repro/.
// Usage: node scripts/check-reproducibility.mjs [--report path.json]
// Exit code 0: every compared file is identical. Exit code 1: at least one file differs (they are listed).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const reportIndex = process.argv.indexOf('--report');
const reportPath = reportIndex > 0 ? path.resolve(process.argv[reportIndex + 1]) : undefined;
const platformFlag = { win32: '--win', linux: '--linux', darwin: '--mac' }[process.platform];
if (platformFlag === undefined) throw new Error(`unsupported platform ${process.platform}`);
const env = {
  ...process.env,
  SOURCE_DATE_EPOCH:
    process.env.SOURCE_DATE_EPOCH ??
    execFileSync('git', ['log', '-1', '--format=%ct'], { cwd: root, encoding: 'utf8' }).trim(),
};
const pnpmExec = (args) => {
  const [command, argv] =
    process.platform === 'win32'
      ? ['cmd.exe', ['/d', '/s', '/c', `pnpm exec ${args.join(' ')}`]]
      : ['pnpm', ['exec', ...args]];
  execFileSync(command, argv, { cwd: root, env, stdio: 'inherit' });
};
const hashTree = (dir) => {
  const map = {};
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        map[path.relative(dir, full).split(path.sep).join('/')] = createHash('sha256')
          .update(readFileSync(full))
          .digest('hex');
      }
    }
  };
  walk(dir);
  return map;
};

const base = path.join(root, 'dist-repro');
rmSync(base, { recursive: true, force: true });
const runs = [];
for (const n of [1, 2]) {
  rmSync(path.join(root, 'out'), { recursive: true, force: true });
  pnpmExec(['electron-vite', 'build']);
  const outDir = path.join(base, `run${n}`);
  mkdirSync(outDir, { recursive: true });
  pnpmExec([
    'electron-builder',
    '--dir',
    platformFlag,
    '--x64',
    '--publish',
    'never',
    `-c.directories.output=${outDir}`,
  ]);
  const unpacked = readdirSync(outDir, { withFileTypes: true }).find(
    (d) => d.isDirectory() && /unpacked$/.test(d.name),
  );
  if (unpacked === undefined) throw new Error(`no unpacked directory in ${outDir}`);
  const files = hashTree(path.join(outDir, unpacked.name));
  runs.push({
    out: hashTree(path.join(root, 'out')),
    files,
    asar: files['resources/app.asar'],
  });
}
const [a, b] = runs;
const diff = (x, y) =>
  [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => x[k] !== y[k]).sort();
const result = {
  platform: process.platform,
  sourceDateEpoch: env.SOURCE_DATE_EPOCH,
  node: process.version,
  outFiles: Object.keys(a.out).length,
  unpackedFiles: Object.keys(a.files).length,
  appAsarSha256: [a.asar, b.asar],
  appAsarIdentical: a.asar !== undefined && a.asar === b.asar,
  outDifferences: diff(a.out, b.out),
  unpackedDifferences: diff(a.files, b.files),
};
console.log(JSON.stringify(result, null, 2));
if (reportPath !== undefined) writeFileSync(reportPath, `${JSON.stringify(result, null, 2)}\n`);
rmSync(base, { recursive: true, force: true });
process.exit(
  result.appAsarIdentical &&
    result.outDifferences.length === 0 &&
    result.unpackedDifferences.length === 0
    ? 0
    : 1,
);
