import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DemoPackError,
  fetchOriginals,
  matchesRecord,
  readProvenance,
  verifyOriginals,
  type DemoProvenance,
} from '../../scripts/demo-pack/demo-pack-lib.mjs';
// Offline: an in-memory fetch stands in for OpenGameArt (the test setup blocks real network use).
const sha = (data: Buffer): string => createHash('sha256').update(data).digest('hex');
const GOOD = Buffer.from('good audio bytes');
const OTHER = Buffer.from('other audio bytes');
const base = 'http://127.0.0.1:9';
let dir = '';
let hits: string[] = [];
const fakeFetch: typeof fetch = (input) => {
  const url = new URL(String(input));
  hits.push(url.pathname);
  const body = (data: Buffer): Promise<Response> =>
    Promise.resolve(new Response(new Uint8Array(data)));
  if (url.pathname === '/good.flac') return body(GOOD);
  if (url.pathname === '/tampered.flac') return body(Buffer.alloc(GOOD.length, 1));
  if (url.pathname === '/long.flac') return body(Buffer.concat([GOOD, GOOD]));
  return Promise.resolve(new Response(null, { status: 404 }));
};
function setup(urlPath: string, record: Partial<DemoProvenance['tracks'][number]> = {}) {
  dir = mkdtempSync(path.join(tmpdir(), 'necroamp-demo-lib-'));
  hits = [];
  const provenance: DemoProvenance = {
    tracks: [
      {
        id: 't1',
        originalFile: 'dist-demo/originals/t1--good.flac',
        originalSha256: sha(GOOD),
        originalSizeBytes: GOOD.length,
        downloadUrl: `${base}${urlPath}`,
        ...record,
      },
    ],
  };
  const originalsDir = path.join(dir, 'originals');
  return { provenance, originalsDir, file: path.join(originalsDir, 't1--good.flac') };
}
const cleanup = (): void => rmSync(dir, { recursive: true, force: true });
describe('fetchOriginals', () => {
  it('downloads, verifies and moves a matching file into place', async () => {
    const { provenance, originalsDir, file } = setup('/good.flac');
    expect(await fetchOriginals({ provenance, originalsDir, fetchImpl: fakeFetch })).toEqual([
      { id: 't1', status: 'downloaded' },
    ]);
    expect(readFileSync(file)).toEqual(GOOD);
    expect(readdirSync(originalsDir)).toEqual(['t1--good.flac']);
    cleanup();
  });
  it('skips a file that already matches without a request', async () => {
    const { provenance, originalsDir, file } = setup('/good.flac');
    mkdirSync(originalsDir, { recursive: true });
    writeFileSync(file, GOOD);
    expect(await fetchOriginals({ provenance, originalsDir, fetchImpl: fakeFetch })).toEqual([
      { id: 't1', status: 'cached' },
    ]);
    expect(hits).toEqual([]);
    cleanup();
  });
  it('replaces a stale local file that does not match', async () => {
    const { provenance, originalsDir, file } = setup('/good.flac');
    mkdirSync(originalsDir, { recursive: true });
    writeFileSync(file, OTHER);
    await fetchOriginals({ provenance, originalsDir, fetchImpl: fakeFetch });
    expect(readFileSync(file)).toEqual(GOOD);
    cleanup();
  });
  it('fails closed on a SHA-256 mismatch, leaves nothing behind and does not substitute', async () => {
    const { provenance, originalsDir } = setup('/tampered.flac');
    await expect(
      fetchOriginals({ provenance, originalsDir, fetchImpl: fakeFetch }),
    ).rejects.toThrow(/mismatch/);
    expect(readdirSync(originalsDir)).toEqual([]);
    cleanup();
  });
  it('fails closed when the download is larger than the recorded size', async () => {
    const { provenance, originalsDir } = setup('/long.flac');
    await expect(
      fetchOriginals({ provenance, originalsDir, fetchImpl: fakeFetch }),
    ).rejects.toBeInstanceOf(DemoPackError);
    expect(readdirSync(originalsDir)).toEqual([]);
    cleanup();
  });
  it('fails after bounded retries on HTTP errors', async () => {
    const { provenance, originalsDir } = setup('/missing.flac');
    await expect(
      fetchOriginals({ provenance, originalsDir, fetchImpl: fakeFetch, retryDelayMs: 1 }),
    ).rejects.toThrow(/HTTP 404/);
    expect(hits).toHaveLength(3);
    cleanup();
  });
  it('rejects non-https remote URLs and malformed records before any request', async () => {
    const insecure = setup('/good.flac', { downloadUrl: 'http://example.com/a.flac' });
    await expect(
      fetchOriginals({
        provenance: insecure.provenance,
        originalsDir: insecure.originalsDir,
        fetchImpl: fakeFetch,
      }),
    ).rejects.toThrow(/https/);
    cleanup();
    const badHash = setup('/good.flac', { originalSha256: 'xyz' });
    await expect(
      fetchOriginals({
        provenance: badHash.provenance,
        originalsDir: badHash.originalsDir,
        fetchImpl: fakeFetch,
      }),
    ).rejects.toThrow(/SHA-256 digest/);
    cleanup();
    expect(hits).toEqual([]);
  });
});
describe('verifyOriginals and matchesRecord', () => {
  it('passes for matching files and fails for missing or altered ones', async () => {
    const { provenance, originalsDir, file } = setup('/good.flac');
    await expect(verifyOriginals({ provenance, originalsDir })).rejects.toBeInstanceOf(
      DemoPackError,
    );
    mkdirSync(originalsDir, { recursive: true });
    writeFileSync(file, GOOD);
    await expect(verifyOriginals({ provenance, originalsDir })).resolves.toBeUndefined();
    expect(await matchesRecord(file, provenance.tracks[0]!)).toBe(true);
    writeFileSync(file, Buffer.alloc(GOOD.length, 2));
    expect(await matchesRecord(file, provenance.tracks[0]!)).toBe(false);
    cleanup();
  });
});
describe('committed provenance', () => {
  it('has 12 tracks with https URLs, SHA-256 digests and unique ids', async () => {
    const provenance = await readProvenance(path.resolve(__dirname, '..', '..'));
    expect(provenance.tracks).toHaveLength(12);
    expect(new Set(provenance.tracks.map((t) => t.id)).size).toBe(12);
    for (const t of provenance.tracks) {
      expect(t.downloadUrl).toMatch(/^https:\/\/opengameart\.org\//);
      expect(t.originalSha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });
});
