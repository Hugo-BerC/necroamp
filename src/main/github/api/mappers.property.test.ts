import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { decodeBase64, decodeContent } from './mappers';
import { upstreamContentsSchema, upstreamRunsSchema, upstreamSearchSchema } from './upstream';

describe('response parsing (property)', () => {
  it('upstream schemas never throw on arbitrary JSON', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        for (const schema of [upstreamRunsSchema, upstreamSearchSchema, upstreamContentsSchema]) {
          expect(() => schema.safeParse(value)).not.toThrow();
        }
      }),
      { numRuns: 300 },
    );
  });

  it('decodeBase64 and decodeContent are total', () => {
    fc.assert(
      fc.property(fc.string(), fc.uint8Array({ maxLength: 200 }), (text, bytes) => {
        const decoded = decodeBase64(text);
        expect(decoded === null || decoded instanceof Uint8Array).toBe(true);
        expect(['text', 'binary']).toContain(decodeContent(bytes).kind);
      }),
    );
  });

  it('round-trips valid UTF-8 text without NUL bytes', () => {
    fc.assert(
      fc.property(
        fc.string().filter((s) => !s.includes('\0')),
        (text) => {
          const bytes = decodeBase64(Buffer.from(text, 'utf8').toString('base64'));
          expect(bytes).not.toBeNull();
          expect(decodeContent(bytes ?? new Uint8Array())).toEqual({ kind: 'text', text });
        },
      ),
    );
  });
});
