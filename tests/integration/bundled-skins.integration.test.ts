import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateSvg } from '@main/skins/svg-safety';
import { isSafeAssetPath, skinManifestSchema, SKIN_LIMITS } from '@shared/skins';

// Skin Engine QA: every bundled skin on disk must pass the same gates the running app applies
// (manifest schema, asset path rules, SVG safety, size and count limits). A skin that fails here is
// shown as "Unavailable" in the running app.
const SKINS_DIR = path.resolve(__dirname, '..', '..', 'skins');
const BUNDLED = readdirSync(SKINS_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

describe('bundled skins on disk', () => {
  it('ships Morgul Revenant, Analog 1984, Biomechanical Nightmare and Necrotic Laboratory', () => {
    expect(BUNDLED).toEqual(
      expect.arrayContaining([
        'morgul-revenant',
        'analog-1984',
        'biomechanical-nightmare',
        'necrotic-laboratory',
      ]),
    );
  });

  describe.each(BUNDLED)('%s', (dir) => {
    const root = path.join(SKINS_DIR, dir);
    const manifestRaw = readFileSync(path.join(root, 'skin.json'), 'utf8');

    it('has a manifest under the size limit that passes the strict schema', () => {
      expect(Buffer.byteLength(manifestRaw)).toBeLessThanOrEqual(SKIN_LIMITS.manifestBytes);
      const parsed = skinManifestSchema.safeParse(JSON.parse(manifestRaw));
      expect(
        parsed.success ? [] : parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      ).toEqual([]);
    });

    it('declares only safe asset paths, all present, within count and total size limits', () => {
      const manifest = skinManifestSchema.parse(JSON.parse(manifestRaw));
      const declared = Object.values(manifest.assets);
      expect(declared.length).toBeLessThanOrEqual(SKIN_LIMITS.assetCount);
      let total = 0;
      for (const asset of declared) {
        expect(isSafeAssetPath(asset.path), asset.path).toBe(true);
        const size = statSync(path.join(root, asset.path)).size;
        total += size;
        const limit =
          asset.type === 'svg'
            ? SKIN_LIMITS.svgBytes
            : asset.type === 'woff2'
              ? SKIN_LIMITS.fontBytes
              : SKIN_LIMITS.rasterBytes;
        expect(size, asset.path).toBeLessThanOrEqual(limit);
      }
      expect(total).toBeLessThanOrEqual(SKIN_LIMITS.totalAssetBytes);
    });

    it('has the directory name equal to the manifest id', () => {
      expect(skinManifestSchema.parse(JSON.parse(manifestRaw)).id).toBe(dir);
    });

    it('has only SVG files that pass the SVG safety validator', () => {
      const failures: string[] = [];
      for (const entry of readdirSync(root, { withFileTypes: true, recursive: true })) {
        if (!entry.isFile() || !entry.name.endsWith('.svg')) continue;
        const full = path.join(entry.parentPath, entry.name);
        const verdict = validateSvg(readFileSync(full));
        if (!verdict.ok) failures.push(`${path.relative(root, full)}: ${verdict.reason}`);
      }
      expect(failures).toEqual([]);
    });
  });
});
