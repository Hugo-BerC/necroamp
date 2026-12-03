// Downloads the demo music originals listed in docs/demo-music/provenance.json into
// dist-demo/originals and verifies each one against its recorded SHA-256 and size.
// Fails closed (exit 1) on any mismatch and never substitutes a track. Audio is never committed.
// Usage: node scripts/demo-pack/fetch-originals.mjs
import { join } from 'node:path';
import { ensureEvidence, fetchOriginals, readProvenance } from './demo-pack-lib.mjs';

const root = process.cwd();
try {
  const provenance = await readProvenance(root);
  const results = await fetchOriginals({
    provenance,
    originalsDir: join(root, 'dist-demo', 'originals'),
    log: (message) => console.log(message),
  });
  if (await ensureEvidence(root)) console.log('copied licence evidence to dist-demo/evidence');
  const downloaded = results.filter((r) => r.status === 'downloaded').length;
  console.log(`verified ${results.length} originals (${downloaded} downloaded)`);
} catch (error) {
  console.error(`demo:fetch failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
