import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildSbomJson, type DemoTrack } from '../../scripts/sbom-lib.mjs';

// Builds a small fake release bundle (six installers, demo ZIP, sidecar, SBOM, smoke files) in a temporary directory,
// runs scripts/write-release-metadata.mjs on it and checks scripts/verify-release-bundle.mjs against it.
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const COMMIT = '0123456789abcdef0123456789abcdef01234567';
const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
  version: string;
};
const provenance = JSON.parse(
  readFileSync(path.join(ROOT, 'docs', 'demo-music', 'provenance.json'), 'utf8'),
) as { tracks: DemoTrack[] };
const VERSION = pkg.version;
const INSTALLERS = [
  `NecroAmp-Setup-${VERSION}-win-x64.exe`,
  `NecroAmp-${VERSION}-win-x64-portable.exe`,
  `NecroAmp-${VERSION}-mac-arm64.dmg`,
  `NecroAmp-${VERSION}-mac-x64.dmg`,
  `NecroAmp-${VERSION}-linux-x64.AppImage`,
  `NecroAmp-${VERSION}-linux-x64.deb`,
];
const sha = (data: string | Buffer): string => createHash('sha256').update(data).digest('hex');

function sbom(tracks: DemoTrack[]): string {
  const inventory = [
    {
      dependencies: Object.fromEntries(
        Array.from({ length: 12 }, (_, i) => [`dep-${i}`, { version: '1.0.0' }]),
      ),
    },
  ];
  return buildSbomJson({
    inventory,
    licenses: {},
    app: { name: 'necroamp', version: VERSION, license: 'MIT' },
    electron: { name: 'electron', version: '45.5.0', license: 'MIT' },
    commit: COMMIT,
    sourceDateEpoch: 1_700_000_000,
    toolVersion: '10.5.1',
    demoTracks: tracks,
  });
}

let dir = '';
const write = (name: string, data: string): void => writeFileSync(path.join(dir, name), data);
function metadata(): void {
  execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'write-release-metadata.mjs'), dir], {
    env: {
      ...process.env,
      VERSION,
      TAG: `v${VERSION}`,
      COMMIT,
      EVENT_NAME: 'workflow_dispatch',
      REPO: 'owner/necroamp',
      RUN_ID: '1',
      RUN_ATTEMPT: '1',
      SOURCE_DATE_EPOCH: '1700000000',
      PNPM_VERSION: '10.0.0',
    },
    stdio: 'pipe',
  });
}
function verify(): { status: number | null; output: string } {
  const r = spawnSync(
    process.execPath,
    [path.join(ROOT, 'scripts', 'verify-release-bundle.mjs'), dir],
    { env: { ...process.env, VERSION, EXPECTED_COMMIT: COMMIT }, encoding: 'utf8' },
  );
  return { status: r.status, output: `${r.stdout}${r.stderr}` };
}
function fill(tracks: DemoTrack[] = provenance.tracks): void {
  for (const name of INSTALLERS) write(name, `installer ${name}`);
  write('necroamp-demo-music.zip', 'zip bytes');
  write('necroamp-demo-music.zip.sha256', `${sha('zip bytes')}  necroamp-demo-music.zip\n`);
  write('sbom.cdx.json', sbom(tracks));
  for (const id of ['win-x64', 'mac-arm64', 'mac-x64', 'linux-x64']) {
    write(
      `smoke-${id}.txt`,
      `platform=${id}\nsmoke_outcome=success\ninstallers_outcome=success\nsmoke_required=true\n`,
    );
  }
}

describe('release bundle verification', () => {
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'necroamp-bundle-'));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('accepts a complete bundle with the six installers, the demo ZIP and a demo-aware SBOM', () => {
    fill();
    metadata();
    const meta = JSON.parse(readFileSync(path.join(dir, 'release-metadata.json'), 'utf8')) as {
      demoMusic: { zip: string; tracks: number };
      files: { name: string }[];
    };
    expect(meta.demoMusic).toMatchObject({ zip: 'necroamp-demo-music.zip', tracks: 12 });
    expect(meta.files.map((f) => f.name)).toContain('necroamp-demo-music.zip');
    expect(verify()).toMatchObject({ status: 0 });
  });

  it('fails when the demo ZIP is missing', () => {
    fill();
    rmSync(path.join(dir, 'necroamp-demo-music.zip'));
    metadata();
    const result = verify();
    expect(result.status).toBe(1);
    expect(result.output).toContain('FAIL bundle contains exactly one necroamp-demo-music.zip');
  });

  it('fails when the demo ZIP no longer matches its sidecar checksum', () => {
    fill();
    write('necroamp-demo-music.zip', 'tampered bytes');
    metadata();
    const result = verify();
    expect(result.status).toBe(1);
    expect(result.output).toContain(
      'FAIL necroamp-demo-music.zip.sha256 matches necroamp-demo-music.zip',
    );
  });

  it('fails when the ZIP is altered after the metadata and checksums were written', () => {
    fill();
    metadata();
    write('necroamp-demo-music.zip', 'altered later');
    expect(verify().status).toBe(1);
  });

  it('fails when an installer is missing', () => {
    fill();
    rmSync(path.join(dir, INSTALLERS[3] as string));
    metadata();
    expect(verify().status).toBe(1);
  });

  it('fails when the SBOM omits a demo track', () => {
    fill(provenance.tracks.slice(1));
    metadata();
    const result = verify();
    expect(result.status).toBe(1);
    expect(result.output).toContain('FAIL SBOM lists demo track');
  });

  it('fails when the SBOM lists a demo track with a different SHA-256', () => {
    const first = provenance.tracks[0] as DemoTrack;
    fill([{ ...first, originalSha256: 'b'.repeat(64) }, ...provenance.tracks.slice(1)]);
    metadata();
    expect(verify().status).toBe(1);
  });
});
