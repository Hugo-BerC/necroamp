// Stages the bundled demo music for electron-builder (extraResources: build-demo/demo-music).
// Verifies the originals against docs/demo-music/provenance.json first, then copies the unmodified
// audio under its distributed name and writes the manifest, licence documents and original cover.
// Usage: node scripts/demo-pack/stage-demo.mjs   (run "node scripts/demo-pack/fetch-originals.mjs" first)
import { copyFile, cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import {
  DemoPackError,
  EVIDENCE_RELATIVE_PATH,
  originalFileName,
  readProvenance,
  verifyOriginals,
} from './demo-pack-lib.mjs';

const MAX_COVER_BYTES = 2 * 1024 * 1024; // Equals MAX_ARTWORK_BYTES in src/main/library/artwork.ts.
const COVER_FILE = 'cover.png';
const root = process.cwd();
const outDir = join(root, 'build-demo', 'demo-music');

try {
  const provenance = await readProvenance(root);
  const originalsDir = join(root, 'dist-demo', 'originals');
  await verifyOriginals({ provenance, originalsDir });
  await rm(join(root, 'build-demo'), { recursive: true, force: true });
  await mkdir(join(outDir, 'tracks'), { recursive: true });
  const tracks = [];
  for (const track of provenance.tracks) {
    const fileName = String(track.distributedFileName);
    if (!/^[A-Za-z0-9._-]+$/.test(fileName)) {
      throw new DemoPackError(`track ${track.id}: unsafe distributedFileName`);
    }
    // The audio is copied byte for byte; only the name changes (provenance conversions is empty).
    if (track.conversions.length > 0) {
      throw new DemoPackError(`track ${track.id}: conversions are not supported by the stager`);
    }
    await copyFile(join(originalsDir, originalFileName(track)), join(outDir, 'tracks', fileName));
    tracks.push({
      file: `tracks/${fileName}`,
      title: track.title,
      artist: track.artist,
      format: track.format,
      sha256: track.originalSha256,
      sizeBytes: track.originalSizeBytes,
    });
  }
  const cover = await sharp(await readFile(join(root, 'scripts', 'demo-pack', 'cover.svg')))
    .resize(1024, 1024)
    .png({ compressionLevel: 9 })
    .toBuffer();
  if (cover.length >= MAX_COVER_BYTES) throw new DemoPackError('cover.png exceeds 2 MiB');
  await writeFile(join(outDir, COVER_FILE), cover);
  await writeFile(
    join(outDir, 'manifest.json'),
    `${JSON.stringify({ schemaVersion: 1, cover: COVER_FILE, tracks }, null, 2)}\n`,
  );
  const docs = join(root, 'docs', 'demo-music');
  await copyFile(join(docs, 'LICENSES.pack.md'), join(outDir, 'LICENSES.md'));
  await copyFile(join(docs, 'README.pack.md'), join(outDir, 'README.md'));
  await copyFile(join(docs, 'provenance.json'), join(outDir, 'provenance.json'));
  await cp(join(root, EVIDENCE_RELATIVE_PATH), join(outDir, 'evidence'), { recursive: true });
  const total = tracks.reduce((sum, t) => sum + t.sizeBytes, 0);
  const coverInfo = await stat(join(outDir, COVER_FILE));
  console.log(
    `staged ${tracks.length} tracks (${total} bytes) and ${COVER_FILE} (${coverInfo.size} bytes) in ${outDir}`,
  );
} catch (error) {
  console.error(`demo:stage failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
