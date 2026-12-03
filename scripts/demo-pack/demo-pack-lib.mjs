// Shared helpers for the demo music pack scripts (fetch-originals.mjs, stage-demo.mjs).
// No dependency beyond Node 24. Every download is checked against the SHA-256 and size recorded in
// docs/demo-music/provenance.json. A mismatch fails closed and never substitutes another file.
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { cp, mkdir, readFile, rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export const PROVENANCE_RELATIVE_PATH = 'docs/demo-music/provenance.json';
export const EVIDENCE_RELATIVE_PATH = 'docs/demo-music/evidence';
const SHA256_PATTERN = /^[0-9a-f]{64}$/;
const DOWNLOAD_ATTEMPTS = 3;
const DOWNLOAD_TIMEOUT_MS = 10 * 60 * 1000;

export class DemoPackError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DemoPackError';
  }
}

export async function sha256File(filePath) {
  const hash = createHash('sha256');
  await pipeline(createReadStream(filePath), async (source) => {
    for await (const chunk of source) hash.update(chunk);
  });
  return hash.digest('hex');
}

export async function readProvenance(root) {
  const parsed = JSON.parse(await readFile(join(root, PROVENANCE_RELATIVE_PATH), 'utf8'));
  if (!Array.isArray(parsed.tracks) || parsed.tracks.length === 0) {
    throw new DemoPackError('provenance.json has no tracks');
  }
  return parsed;
}

/** Name of a track's original file inside the originals directory. Never contains a separator. */
export function originalFileName(track) {
  const name = String(track.originalFile ?? '')
    .split(/[\\/]/)
    .at(-1);
  if (name === undefined || name === '' || name === '..' || name === '.') {
    throw new DemoPackError(`track ${track.id}: invalid originalFile`);
  }
  return name;
}

function assertTrackRecord(track) {
  if (!SHA256_PATTERN.test(String(track.originalSha256 ?? ''))) {
    throw new DemoPackError(`track ${track.id}: originalSha256 is not a SHA-256 digest`);
  }
  if (!Number.isSafeInteger(track.originalSizeBytes) || track.originalSizeBytes <= 0) {
    throw new DemoPackError(`track ${track.id}: originalSizeBytes is not a positive integer`);
  }
}

/** Resolves to true when the file exists with the recorded size and SHA-256. */
export async function matchesRecord(filePath, track) {
  let info;
  try {
    info = await stat(filePath);
  } catch {
    return false;
  }
  if (!info.isFile() || info.size !== track.originalSizeBytes) return false;
  return (await sha256File(filePath)) === track.originalSha256;
}

function assertAllowedUrl(rawUrl, track) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new DemoPackError(`track ${track.id}: downloadUrl is not a URL`);
  }
  const loopback = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) {
    throw new DemoPackError(`track ${track.id}: downloadUrl must use https`);
  }
  return url;
}

async function downloadOnce(url, tempPath, track, fetchImpl) {
  const response = await fetchImpl(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
  });
  if (!response.ok || response.body === null) {
    throw new Error(`HTTP ${response.status}`);
  }
  const hash = createHash('sha256');
  let size = 0;
  const limit = track.originalSizeBytes;
  await pipeline(
    Readable.fromWeb(response.body),
    async function* (source) {
      for await (const chunk of source) {
        size += chunk.length;
        if (size > limit)
          throw new DemoPackError(`track ${track.id}: download exceeds ${limit} bytes`);
        hash.update(chunk);
        yield chunk;
      }
    },
    createWriteStream(tempPath),
  );
  return { size, sha256: hash.digest('hex') };
}

/**
 * Ensures every original exists in `originalsDir` with the recorded SHA-256 and size. A file that
 * already matches is kept. Otherwise it is downloaded to a temporary file, verified and moved into
 * place. Throws DemoPackError on any mismatch; nothing is substituted.
 */
export async function fetchOriginals({
  provenance,
  originalsDir,
  fetchImpl = fetch,
  log = () => undefined,
  retryDelayMs = 1000,
}) {
  await mkdir(originalsDir, { recursive: true });
  const results = [];
  for (const track of provenance.tracks) {
    assertTrackRecord(track);
    const target = join(originalsDir, originalFileName(track));
    if (await matchesRecord(target, track)) {
      log(`ok (cached) ${track.id}`);
      results.push({ id: track.id, status: 'cached' });
      continue;
    }
    const url = assertAllowedUrl(track.downloadUrl, track);
    const tempPath = `${target}.download`;
    let outcome;
    for (let attempt = 1; outcome === undefined; attempt += 1) {
      try {
        outcome = await downloadOnce(url, tempPath, track, fetchImpl);
      } catch (error) {
        await rm(tempPath, { force: true });
        if (error instanceof DemoPackError || attempt >= DOWNLOAD_ATTEMPTS) {
          throw error instanceof DemoPackError
            ? error
            : new DemoPackError(
                `track ${track.id}: download failed (${String(error?.message ?? error)})`,
              );
        }
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs * attempt));
      }
    }
    if (outcome.size !== track.originalSizeBytes || outcome.sha256 !== track.originalSha256) {
      await rm(tempPath, { force: true });
      throw new DemoPackError(
        `track ${track.id}: SHA-256 or size mismatch (expected ${track.originalSha256} / ${track.originalSizeBytes}, got ${outcome.sha256} / ${outcome.size})`,
      );
    }
    await rename(tempPath, target);
    log(`ok (downloaded) ${track.id}`);
    results.push({ id: track.id, status: 'downloaded' });
  }
  return results;
}

/** Verifies originals without downloading. Throws DemoPackError when one is missing or differs. */
export async function verifyOriginals({ provenance, originalsDir }) {
  for (const track of provenance.tracks) {
    assertTrackRecord(track);
    const target = join(originalsDir, originalFileName(track));
    if (!(await matchesRecord(target, track))) {
      throw new DemoPackError(
        `track ${track.id}: ${target} is missing or does not match provenance.json. Run "node scripts/demo-pack/fetch-originals.mjs".`,
      );
    }
  }
}

/** Copies the committed licence evidence next to the originals when it is not there yet. */
export async function ensureEvidence(root) {
  const target = join(root, 'dist-demo', 'evidence');
  try {
    await stat(target);
    return false;
  } catch {
    await mkdir(join(root, 'dist-demo'), { recursive: true });
    await cp(join(root, EVIDENCE_RELATIVE_PATH), target, { recursive: true });
    return true;
  }
}
