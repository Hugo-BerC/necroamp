// Verifies a release bundle: the six installers and the SBOM exist exactly once, SHA256SUMS.txt and
// release-metadata.json agree with the real files, and the metadata and the SBOM identify the expected source commit.
// Usage: node scripts/verify-release-bundle.mjs [bundle-dir]     (default: bundle)
// Environment: VERSION (required), EXPECTED_COMMIT (required: the commit the metadata must name).
// Exit code 0 only when every check passes. Reads files only.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { serialNumberFromCommit } from './sbom-lib.mjs';

const bundle = path.resolve(process.argv[2] ?? 'bundle');
const version = process.env.VERSION;
const expectedCommit = process.env.EXPECTED_COMMIT;
if (!version || !expectedCommit) throw new Error('VERSION and EXPECTED_COMMIT are required');
const failures = [];
const check = (ok, message) => {
  if (!ok) failures.push(message);
  console.log(`${ok ? 'PASS' : 'FAIL'} ${message}`);
};
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const names = readdirSync(bundle).filter((n) => statSync(path.join(bundle, n)).isFile());

const artifacts = [
  `NecroAmp-Setup-${version}-win-x64.exe`,
  `NecroAmp-${version}-win-x64-portable.exe`,
  `NecroAmp-${version}-mac-arm64.dmg`,
  `NecroAmp-${version}-mac-x64.dmg`,
  `NecroAmp-${version}-linux-x64.AppImage`,
  `NecroAmp-${version}-linux-x64.deb`,
  'sbom.cdx.json',
  'release-metadata.json',
  'SHA256SUMS.txt',
];
for (const name of artifacts) {
  check(names.filter((n) => n === name).length === 1, `bundle contains exactly one ${name}`);
}

const sums = new Map();
for (const line of readFileSync(path.join(bundle, 'SHA256SUMS.txt'), 'utf8').trim().split('\n')) {
  const m = /^([0-9a-f]{64}) [ *](.+)$/.exec(line);
  if (m === null) {
    check(false, `SHA256SUMS.txt line is well formed: ${line}`);
    continue;
  }
  sums.set(m[2], m[1]);
}
for (const name of names.filter((n) => n !== 'SHA256SUMS.txt')) {
  check(sums.get(name) === sha256(path.join(bundle, name)), `SHA256SUMS.txt matches ${name}`);
}
check(
  [...sums.keys()].every((n) => names.includes(n)),
  'SHA256SUMS.txt lists no missing file',
);

const meta = JSON.parse(readFileSync(path.join(bundle, 'release-metadata.json'), 'utf8'));
check(
  meta.commit === expectedCommit,
  `release-metadata.json commit ${meta.commit} is ${expectedCommit}`,
);
check(meta.version === version, `release-metadata.json version is ${version}`);
check(meta.published === false, 'release-metadata.json says published=false');
check(meta.sbom === 'sbom.cdx.json', 'release-metadata.json names the SBOM');
for (const f of meta.files) {
  const file = path.join(bundle, f.name);
  const ok = names.includes(f.name) && statSync(file).size === f.bytes && sha256(file) === f.sha256;
  check(ok, `release-metadata.json matches ${f.name} (bytes and sha256)`);
}
for (const name of artifacts.filter(
  (n) => n !== 'release-metadata.json' && n !== 'SHA256SUMS.txt',
)) {
  check(
    meta.files.some((f) => f.name === name),
    `release-metadata.json lists ${name}`,
  );
}

const sbom = JSON.parse(readFileSync(path.join(bundle, 'sbom.cdx.json'), 'utf8'));
check(sbom.bomFormat === 'CycloneDX' && sbom.specVersion === '1.6', 'SBOM is CycloneDX 1.6 JSON');
check(
  sbom.serialNumber === serialNumberFromCommit(expectedCommit),
  'SBOM serial number derives from the source commit',
);
check(
  sbom.metadata?.component?.description?.includes(expectedCommit) === true,
  'SBOM names the source commit',
);
check(
  (sbom.components ?? []).some((c) => c.name === 'electron' && c.type === 'framework'),
  'SBOM lists the Electron runtime',
);
check(
  (sbom.components ?? []).length > 10,
  `SBOM lists ${(sbom.components ?? []).length} components`,
);

if (failures.length > 0) {
  console.error(`\n${failures.length} bundle check(s) failed`);
  process.exit(1);
}
console.log('\nrelease bundle verified');
