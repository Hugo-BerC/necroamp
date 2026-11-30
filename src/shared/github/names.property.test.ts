import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { normalizeRepoPath } from './names';

describe('normalizeRepoPath (property)', () => {
  it('never throws and never accepts an escaping path', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.anything()), (input) => {
        const result = normalizeRepoPath(input);
        if (!result.ok) return;
        expect(typeof input).toBe('string');
        const text = input as string;
        expect(text.startsWith('/')).toBe(false);
        expect(text.includes('\\')).toBe(false);
        expect(result.path).toBe(text);
        for (const segment of result.segments) {
          const decoded = decodeURIComponent(segment);
          expect(['', '.', '..']).not.toContain(decoded);
          expect(decoded.includes('/')).toBe(false);
        }
      }),
      { numRuns: 500 },
    );
  });

  it('rejects any path containing a dot segment, however it is spelled', () => {
    const dot = fc.constantFrom('..', '.', '%2e%2e', '%2E', '%2e', '..%2f');
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom('src', 'a-b', 'x.y'), { maxLength: 3 }),
        dot,
        fc.array(fc.constantFrom('src', 'z'), { maxLength: 3 }),
        (before, bad, after) => {
          expect(normalizeRepoPath([...before, bad, ...after].join('/')).ok).toBe(false);
        },
      ),
    );
  });

  it('accepts plain shallow segments joined by slashes', () => {
    fc.assert(
      fc.property(
        fc.array(fc.stringMatching(/^[A-Za-z0-9_-]{1,12}$/), { minLength: 1, maxLength: 5 }),
        (segments) => {
          expect(normalizeRepoPath(segments.join('/'))).toEqual({
            ok: true,
            path: segments.join('/'),
            segments,
          });
        },
      ),
    );
  });
});
