import { describe, expect, it } from 'vitest';
import { resolveBuildClientId } from './client-id-build';

const NAME = 'NECROAMP_GITHUB_CLIENT_ID';

describe('resolveBuildClientId', () => {
  it('accepts a well-formed value and trims it', () => {
    expect(resolveBuildClientId(' Iv23liExampleOnly0000 ', true, NAME)).toEqual({
      ok: true,
      value: 'Iv23liExampleOnly0000',
      warning: null,
    });
  });

  it('warns and embeds an empty value for a non-release build without a value', () => {
    for (const raw of [undefined, '', '   ']) {
      const result = resolveBuildClientId(raw, false, NAME);
      expect(result).toMatchObject({ ok: true, value: '' });
      expect(result.ok && result.warning).toContain(NAME);
    }
  });

  it('fails a release build when the value is missing (D3)', () => {
    for (const raw of [undefined, '', '  ']) {
      const result = resolveBuildClientId(raw, true, NAME);
      expect(result.ok).toBe(false);
    }
  });

  it('fails a malformed value and never echoes it', () => {
    const bad = 'bad value with spaces';
    for (const release of [true, false]) {
      const result = resolveBuildClientId(bad, release, NAME);
      expect(result.ok).toBe(false);
      expect(JSON.stringify(result)).not.toContain('spaces');
      expect(JSON.stringify(result)).toContain(NAME);
    }
  });
});
