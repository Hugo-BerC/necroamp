// Generates a CycloneDX 1.6 JSON SBOM of the production dependencies, the Electron runtime and the bundled demo music
// tracks (data components from docs/demo-music/provenance.json).
// Usage: node scripts/generate-sbom.mjs [output-path]     (default bundle/sbom.cdx.json)
// Needs "pnpm install" first. Local-only: reads node_modules via pnpm and git, makes no network call.
// Deterministic: the serial number derives from the source commit (SBOM_COMMIT, else git HEAD) and the timestamp from
// SOURCE_DATE_EPOCH (else the commit time).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Validation } from '@cyclonedx/cyclonedx-library';
import { SBOM_SPEC, buildSbomJson } from './sbom-lib.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const out = resolve(root, process.argv[2] ?? 'bundle/sbom.cdx.json');

function pnpm(args) {
  const [command, argv] =
    process.platform === 'win32'
      ? ['cmd.exe', ['/d', '/s', '/c', `pnpm ${args.join(' ')}`]]
      : ['pnpm', args];
  return JSON.parse(
    execFileSync(command, argv, { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }),
  );
}
const git = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

const commit = process.env.SBOM_COMMIT || git(['rev-parse', 'HEAD']);
const epochText = process.env.SOURCE_DATE_EPOCH || git(['log', '-1', '--format=%ct']);
const sourceDateEpoch = Number.parseInt(epochText, 10);
if (!Number.isSafeInteger(sourceDateEpoch))
  throw new Error(`invalid SOURCE_DATE_EPOCH: ${epochText}`);
const electronVersion = pkg.devDependencies?.electron;
if (typeof electronVersion !== 'string')
  throw new Error('package.json has no electron devDependency');
const toolVersion = JSON.parse(
  readFileSync(
    join(root, 'node_modules', '@cyclonedx', 'cyclonedx-library', 'package.json'),
    'utf8',
  ),
).version;

const provenance = JSON.parse(
  readFileSync(join(root, 'docs', 'demo-music', 'provenance.json'), 'utf8'),
);

const json = buildSbomJson({
  inventory: pnpm(['list', '--prod', '--depth', 'Infinity', '--json']),
  licenses: pnpm(['licenses', 'list', '--prod', '--json']),
  app: { name: pkg.name, version: pkg.version, license: pkg.license, homepage: pkg.homepage },
  electron: { name: 'electron', version: electronVersion, license: 'MIT' },
  commit,
  sourceDateEpoch,
  toolVersion,
  demoTracks: provenance.tracks,
});
// Fail the build if the document does not satisfy the CycloneDX 1.6 JSON schema.
const invalid = await new Validation.JsonStrictValidator(SBOM_SPEC.version).validate(json);
if (invalid !== null)
  throw new Error('SBOM failed CycloneDX schema validation: ' + JSON.stringify(invalid));
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, json, 'utf8');
const bom = JSON.parse(json);
console.log(
  `Wrote ${out}: CycloneDX ${bom.specVersion}, ${bom.components.length} components, commit ${commit}.`,
);
