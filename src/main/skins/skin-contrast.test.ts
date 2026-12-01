import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { skinManifestSchema, contrastFailures, type SkinManifest } from '@shared/skins';
import { FOUNDATION_MANIFEST } from './foundation-manifest';
import { validateSkinSemantics } from './skin-semantics';

const load = (id: string): SkinManifest =>
  skinManifestSchema.parse(
    JSON.parse(readFileSync(path.resolve('skins', id, 'skin.json'), 'utf8')),
  );

describe('contrast floors (SK-01)', () => {
  it.each(['morgul-revenant', 'analog-1984', 'biomechanical-nightmare', 'necrotic-laboratory'])(
    'bundled skin %s meets the floors',
    (id) => {
      expect(contrastFailures(load(id))).toEqual([]);
      expect(validateSkinSemantics(load(id)).map((i) => i.code)).not.toContain('CONTRAST');
    },
  );

  it('flags unreadable text and a hidden focus color', () => {
    const m = structuredClone(FOUNDATION_MANIFEST);
    const bad: SkinManifest = {
      ...m,
      id: 'sample',
      tokens: {
        ...m.tokens,
        color: { ...m.tokens.color, text: m.tokens.color.surface, focus: m.tokens.color.appBg },
      },
    };
    const issues = validateSkinSemantics(bad);
    expect(issues).toEqual(
      expect.arrayContaining([
        { code: 'CONTRAST', path: 'tokens.color.text' },
        { code: 'CONTRAST', path: 'tokens.color.focus' },
      ]),
    );
  });
});
