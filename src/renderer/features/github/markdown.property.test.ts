import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { classifyLink, parseMarkdown } from './markdown';

const BLOCK_TYPES = new Set(['heading', 'paragraph', 'code', 'list', 'quote', 'rule', 'table']);

describe('markdown (property)', () => {
  it('parses arbitrary text without throwing and yields only known node types', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 2000 }), (source) => {
        const doc = parseMarkdown(source);
        for (const block of doc.blocks) expect(BLOCK_TYPES.has(block.type)).toBe(true);
        expect(JSON.stringify(doc)).not.toContain('"type":"html"');
      }),
      { numRuns: 200 },
    );
  });

  it('keeps hostile HTML and script text as data, never as a node type', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('<script>x</script>', '<img src=x onerror=1>', '<iframe src=//a></iframe>'),
        fc.string({ maxLength: 40 }),
        (html, text) => {
          const json = JSON.stringify(parseMarkdown(`${text}\n\n${html}\n\n[a](${html})`));
          expect(json).not.toMatch(/"type":"(html|script|iframe|raw)"/);
        },
      ),
    );
  });

  it('classifyLink is total and only externalizes https links', () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.string(), fc.webUrl()),
        fc.constantFrom('', 'docs', 'a/b'),
        (href, dir) => {
          const target = classifyLink(href, dir);
          if (target.kind === 'external') {
            expect(target.url.startsWith('https://')).toBe(true);
            const url = new URL(target.url);
            expect(url.username + url.password).toBe('');
          }
          if (target.kind === 'repo-file' || target.kind === 'repo-dir') {
            expect(target.path.split('/')).not.toContain('..');
            expect(target.path.startsWith('/')).toBe(false);
          }
        },
      ),
      { numRuns: 500 },
    );
  });
});
