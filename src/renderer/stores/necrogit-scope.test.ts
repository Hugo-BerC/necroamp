import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { githubListDirRequestSchema } from '@shared/github';
import { scopeFor } from './necrogit-store';

const request = (path: string, scope: string) => [
  {
    requestId: '0f8fad5b-d9cb-469f-a165-70867728950e',
    scope,
    owner: 'Hugo-BerC',
    repo: 'necroamp',
    ref: 'main',
    path,
  },
];

describe('scopeFor (nested directory regression)', () => {
  it('builds a scope main accepts for nested paths', () => {
    for (const path of [
      'src/main/github',
      '.kiro/steering',
      'docs/a b/c+d@e',
      'x/'.repeat(30) + 'y',
    ]) {
      const parsed = githubListDirRequestSchema.safeParse(request(path, scopeFor(`dir:${path}`)));
      expect(parsed.success, path).toBe(true);
    }
  });

  it('keeps simple keys unchanged and separates distinct nested paths', () => {
    expect(scopeFor('dir:src')).toBe('dir:src');
    expect(scopeFor('dir:src/main')).not.toBe(scopeFor('dir:src_main'));
  });

  it('always yields a valid scope for any key', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 600 }), (path) => {
        expect(scopeFor(`dir:${path}`)).toMatch(/^[A-Za-z0-9_.:-]{1,64}$/);
      }),
    );
  });
});
