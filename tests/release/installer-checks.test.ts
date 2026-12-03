import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkDemoResources, findSecrets } from '../../scripts/installer-checks.mjs';

const sha = (data: string): string => createHash('sha256').update(data).digest('hex');
const TRACKS = ['01-a.flac', '02-b.ogg', '03-c.mp3'].map((name) => ({
  distributedFileName: name,
  originalSha256: sha(`audio ${name}`),
}));
const provenance = { tracks: TRACKS };

let dir = '';
function stage(): void {
  mkdirSync(path.join(dir, 'tracks'), { recursive: true });
  for (const t of TRACKS) {
    writeFileSync(
      path.join(dir, 'tracks', t.distributedFileName),
      `audio ${t.distributedFileName}`,
    );
  }
  writeFileSync(
    path.join(dir, 'manifest.json'),
    JSON.stringify({
      schemaVersion: 1,
      cover: 'cover.png',
      tracks: TRACKS.map((t) => ({
        file: `tracks/${t.distributedFileName}`,
        sha256: t.originalSha256,
      })),
    }),
  );
  for (const name of ['LICENSES.md', 'provenance.json', 'cover.png']) {
    writeFileSync(path.join(dir, name), name);
  }
}

describe('checkDemoResources', () => {
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'necroamp-demo-res-'));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('accepts a complete, unaltered demo-music directory', () => {
    stage();
    expect(checkDemoResources(dir, provenance)).toEqual([]);
  });

  it('fails when the directory is missing', () => {
    expect(checkDemoResources(path.join(dir, 'absent'), provenance)).toHaveLength(1);
  });

  it('fails when a track is missing', () => {
    stage();
    rmSync(path.join(dir, 'tracks', '02-b.ogg'));
    expect(checkDemoResources(dir, provenance).join()).toContain('02-b.ogg is missing');
  });

  it('fails when a track was altered', () => {
    stage();
    writeFileSync(path.join(dir, 'tracks', '03-c.mp3'), 'tampered');
    expect(checkDemoResources(dir, provenance).join()).toContain(
      '03-c.mp3 does not match its recorded SHA-256',
    );
  });

  it('fails when LICENSES.md is missing', () => {
    stage();
    rmSync(path.join(dir, 'LICENSES.md'));
    expect(checkDemoResources(dir, provenance)).toContain('LICENSES.md is missing');
  });

  it('fails when the manifest hash differs from provenance', () => {
    stage();
    writeFileSync(
      path.join(dir, 'manifest.json'),
      JSON.stringify({
        tracks: TRACKS.map((t) => ({
          file: `tracks/${t.distributedFileName}`,
          sha256: 'f'.repeat(64),
        })),
      }),
    );
    expect(checkDemoResources(dir, provenance).join()).toContain('differs from provenance');
  });

  it('fails on an unexpected extra track file', () => {
    stage();
    writeFileSync(path.join(dir, 'tracks', '99-extra.mp3'), 'x');
    expect(checkDemoResources(dir, provenance)).toContain('unexpected file tracks/99-extra.mp3');
  });
});

describe('findSecrets', () => {
  it('flags private keys, GitHub tokens and client secret assignments', () => {
    expect(findSecrets('-----BEGIN RSA PRIVATE KEY-----\nabc')).toHaveLength(1);
    expect(findSecrets(`token ghp_${'A'.repeat(36)}`)).toHaveLength(1);
    expect(findSecrets(`github_pat_${'b'.repeat(40)}`)).toHaveLength(1);
    expect(findSecrets(`const clientSecret = "${'a1'.repeat(20)}";`)).toHaveLength(1);
    expect(findSecrets(`{"client_secret": "${'a1'.repeat(20)}"}`)).toHaveLength(1);
  });

  it('does not flag ordinary text or the public Client ID wiring', () => {
    expect(findSecrets('const clientId = "Iv23liAbCdEfGhIjKlMn"; // public identifier')).toEqual(
      [],
    );
    expect(findSecrets('no client secret is read anywhere')).toEqual([]);
    expect(findSecrets('ghp_short')).toEqual([]);
  });
});
