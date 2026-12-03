// Writes bundle/release-metadata.json and bundle/SHA256SUMS.txt for a release bundle. It never publishes anything.
// Usage: node scripts/write-release-metadata.mjs [bundle-dir]     (default: bundle)
// Environment (set by .github/workflows/release.yml): VERSION, TAG, COMMIT (github.sha), PR_HEAD_SHA (pull_request only),
// EVENT_NAME, REPO, RUN_ID, RUN_ATTEMPT, SOURCE_DATE_EPOCH, PNPM_VERSION.
// "commit" is the exact source commit: the pull request head SHA for pull_request events (github.sha is the synthetic
// merge commit there), github.sha otherwise. SHA256SUMS.txt covers every bundle file except itself and is written last.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const bundle = path.resolve(process.argv[2] ?? 'bundle');
const e = process.env;
const need = (name) => {
  const value = e[name];
  if (value === undefined || value === '')
    throw new Error(`environment variable ${name} is required`);
  return value;
};
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const provenance = JSON.parse(
  readFileSync(path.join(root, 'docs', 'demo-music', 'provenance.json'), 'utf8'),
);
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const listFiles = (exclude) =>
  readdirSync(bundle)
    .filter((n) => statSync(path.join(bundle, n)).isFile() && !exclude.includes(n))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

const smoke = {};
for (const name of listFiles([]).filter((n) => /^smoke-.*\.txt$/.test(n))) {
  const kv = Object.fromEntries(
    readFileSync(path.join(bundle, name), 'utf8')
      .trim()
      .split('\n')
      .map((line) => line.split('=')),
  );
  smoke[kv.platform] = { smoke: kv.smoke_outcome, installers: kv.installers_outcome };
}
const signing = {
  'win-x64': 'unsigned',
  'mac-arm64': 'ad-hoc signed, not notarized',
  'mac-x64': 'ad-hoc signed, not notarized',
  'linux-x64': 'unsigned',
};
const version = need('VERSION');
const eventName = need('EVENT_NAME');
const commit = eventName === 'pull_request' ? need('PR_HEAD_SHA') : need('COMMIT');
const files = listFiles(['SHA256SUMS.txt', 'release-metadata.json']).map((name) => ({
  name,
  bytes: statSync(path.join(bundle, name)).size,
  sha256: sha256(path.join(bundle, name)),
}));
const metadata = {
  name: 'NecroAmp',
  version,
  tag: need('TAG'),
  prerelease: version.includes('-'),
  commit,
  workflowCommit: need('COMMIT'),
  repository: need('REPO'),
  workflowRun: need('RUN_ID'),
  runAttempt: need('RUN_ATTEMPT'),
  trigger: eventName,
  sourceDateEpoch: Number.parseInt(need('SOURCE_DATE_EPOCH'), 10),
  toolchain: {
    node: process.version,
    pnpm: need('PNPM_VERSION'),
    electron: pkg.devDependencies.electron,
    electronBuilder: pkg.devDependencies['electron-builder'],
  },
  signingState: signing,
  packagedSmokeTest: smoke,
  sbom: 'sbom.cdx.json',
  demoMusic: {
    zip: 'necroamp-demo-music.zip',
    checksumFile: 'necroamp-demo-music.zip.sha256',
    tracks: provenance.tracks.length,
    licence: 'CC0-1.0',
  },
  published: false,
  files,
};
writeFileSync(path.join(bundle, 'release-metadata.json'), `${JSON.stringify(metadata, null, 2)}\n`);
const all = listFiles(['SHA256SUMS.txt']);
writeFileSync(
  path.join(bundle, 'SHA256SUMS.txt'),
  `${all.map((name) => `${sha256(path.join(bundle, name))}  ${name}`).join('\n')}\n`,
);
console.log(
  `Wrote release-metadata.json (commit ${commit}) and SHA256SUMS.txt (${all.length} files).`,
);
