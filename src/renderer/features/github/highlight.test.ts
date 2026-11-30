import { beforeAll, describe, expect, it } from 'vitest';
import { MAX_HIGHLIGHT_CHARS, MAX_HIGHLIGHT_LINES, highlightCode } from './highlight';

describe('highlightCode', () => {
  // The tokenizer has a 500 ms time limit. Warm the grammar and regex engine first so a loaded CI
  // machine does not turn the first (cold) call into an unstyled result.
  beforeAll(async () => {
    await highlightCode('const warm = 1;\\n', 'typescript');
  }, 60_000);
  it('colors tokens of a known language as data, never as HTML', async () => {
    const lines = await highlightCode('const answer = "42"; // note\n', 'typescript');
    expect(lines).toHaveLength(1);
    const kinds = new Set((lines[0] ?? []).map((token) => token.kind));
    expect(kinds.has('keyword')).toBe(true);
    expect(kinds.has('string-expression')).toBe(true);
    expect(kinds.has('comment')).toBe(true);
    expect((lines[0] ?? []).map((token) => token.text).join('')).toBe(
      'const answer = "42"; // note',
    );
  }, 30_000);

  it('keeps hostile text as text', async () => {
    const hostile = '<script>alert(1)</script>';
    const lines = await highlightCode(hostile, 'html');
    expect((lines[0] ?? []).map((token) => token.text).join('')).toBe(hostile);
  }, 30_000);

  it('returns plain lines for text, oversized and too many lines', async () => {
    const plain = await highlightCode('a\nb', 'text');
    expect(plain.map((line) => line[0]?.kind)).toEqual([null, null]);
    const huge = await highlightCode('x'.repeat(MAX_HIGHLIGHT_CHARS + 1), 'typescript');
    expect(huge).toHaveLength(1);
    expect(huge[0]?.[0]?.kind).toBeNull();
    const many = await highlightCode('\n'.repeat(MAX_HIGHLIGHT_LINES + 1), 'typescript');
    expect(many[0]?.[0]?.kind).toBeNull();
  });
});
