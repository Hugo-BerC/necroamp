import { describe, expect, it } from 'vitest';
import { normalizeRepoPath, ownerSchema, parentPath, refSchema, repoNameSchema } from './names';

describe('normalizeRepoPath', () => {
  it('accepts the root and nested paths unchanged', () => {
    expect(normalizeRepoPath('')).toEqual({ ok: true, path: '', segments: [] });
    expect(normalizeRepoPath('src/main/index.ts')).toEqual({
      ok: true,
      path: 'src/main/index.ts',
      segments: ['src', 'main', 'index.ts'],
    });
    expect(normalizeRepoPath('.github/workflows/ci.yml').ok).toBe(true);
    expect(normalizeRepoPath('a b/c#d.txt').ok).toBe(true);
  });

  it.each([
    '/etc/passwd',
    '../x',
    'a/../b',
    'a/..',
    './a',
    'a/./b',
    'a//b',
    'a/',
    'a\\b',
    'a\0b',
    'a\nb',
    '%2e%2e/x',
    'a/%2E%2e/b',
    'a/%2e/b',
    'a%2fb',
    'a%5cb',
    'a/%zz',
  ])('rejects %j', (path) => {
    expect(normalizeRepoPath(path).ok).toBe(false);
  });

  it('rejects non-strings and values beyond the bounds', () => {
    expect(normalizeRepoPath(undefined).ok).toBe(false);
    expect(normalizeRepoPath(42).ok).toBe(false);
    expect(normalizeRepoPath('a'.repeat(1025)).ok).toBe(false);
    expect(normalizeRepoPath('a'.repeat(256)).ok).toBe(false);
    expect(normalizeRepoPath(Array.from({ length: 65 }, () => 'a').join('/')).ok).toBe(false);
  });
});

describe('parentPath', () => {
  it('returns the parent directory', () => {
    expect(parentPath('a/b/c.ts')).toBe('a/b');
    expect(parentPath('c.ts')).toBe('');
  });
});

describe('name schemas', () => {
  it('validates owners', () => {
    expect(ownerSchema.safeParse('octo-cat').success).toBe(true);
    for (const bad of ['', '-a', 'a-', 'a/b', 'a b', 'x'.repeat(40), '..'])
      expect(ownerSchema.safeParse(bad).success).toBe(false);
  });
  it('validates repository names', () => {
    expect(repoNameSchema.safeParse('hello.world_1-x').success).toBe(true);
    for (const bad of ['', '.', '..', 'a/b', 'a b', 'x'.repeat(101)])
      expect(repoNameSchema.safeParse(bad).success).toBe(false);
  });
  it('validates refs', () => {
    expect(refSchema.safeParse('feature/necrogit').success).toBe(true);
    expect(refSchema.safeParse('v1.2.3').success).toBe(true);
    for (const bad of [
      '',
      'a..b',
      '/a',
      'a/',
      'a b',
      'a~1',
      'a^',
      'a:b',
      'a\\b',
      '-x',
      'a.lock',
      'a@{1}',
      'a\0',
    ])
      expect(refSchema.safeParse(bad).success).toBe(false);
  });
});
