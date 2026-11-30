import { describe, expect, it } from 'vitest';
import {
  MAX_MARKDOWN_CHARS,
  classifyLink,
  parseMarkdown,
  type Block,
  type Inline,
} from './markdown';

function inlinesOf(block: Block | undefined): readonly Inline[] {
  return block !== undefined && (block.type === 'paragraph' || block.type === 'heading')
    ? block.children
    : [];
}

describe('parseMarkdown', () => {
  it('parses headings, paragraphs, lists, code and tables', () => {
    const doc = parseMarkdown(
      [
        '# Title',
        '',
        'Some **bold** and `code`.',
        '',
        '- one',
        '- [x] two',
        '',
        '```ts',
        'const a = 1;',
        '```',
        '',
        '| a | b |',
        '|---|:-:|',
        '| 1 | 2 |',
      ].join('\n'),
    );
    expect(doc.blocks.map((b) => b.type)).toEqual([
      'heading',
      'paragraph',
      'list',
      'code',
      'table',
    ]);
    const list = doc.blocks[2];
    expect(list?.type === 'list' ? list.items.map((i) => i.checked) : []).toEqual([null, true]);
    const code = doc.blocks[3];
    expect(code).toMatchObject({ type: 'code', language: 'typescript', text: 'const a = 1;' });
    const table = doc.blocks[4];
    expect(table?.type === 'table' ? table.align : []).toEqual([null, 'center']);
  });

  it('turns raw HTML into literal text, never markup', () => {
    const doc = parseMarkdown(
      '<script>alert(1)</script>\n\nHello <img src=x onerror=alert(1)> there',
    );
    const serialized = JSON.stringify(doc);
    expect(serialized).toContain('<script>');
    for (const block of doc.blocks) {
      expect(['paragraph', 'code']).toContain(block.type);
    }
    const second = inlinesOf(doc.blocks[1]);
    expect(second.every((node) => node.type === 'text')).toBe(true);
  });

  it('keeps images as data without any loadable element', () => {
    const doc = parseMarkdown('![logo](https://example.com/x.png) and ![local](a.png)');
    const nodes = inlinesOf(doc.blocks[0]).filter((n) => n.type === 'image');
    expect(nodes).toHaveLength(2);
  });

  it('survives hostile and degenerate input', () => {
    const inputs = [
      '',
      '\u0000\u0001',
      '['.repeat(5000),
      '> '.repeat(500) + 'deep',
      '- '.repeat(500) + 'deep',
      '*'.repeat(10_000),
      '`'.repeat(10_000),
      '|'.repeat(5000),
    ];
    for (const input of inputs) {
      expect(() => parseMarkdown(input)).not.toThrow();
    }
  });

  it('bounds nesting depth', () => {
    const doc = parseMarkdown('> '.repeat(60) + 'deep');
    let depth = 0;
    let current: Block | undefined = doc.blocks[0];
    while (current?.type === 'quote') {
      depth += 1;
      current = current.blocks[0];
    }
    expect(depth).toBeLessThanOrEqual(13);
  });

  it('cuts input over the size bound', () => {
    const doc = parseMarkdown('a '.repeat(MAX_MARKDOWN_CHARS));
    expect(doc.truncated).toBe(true);
  });
});

describe('classifyLink', () => {
  it('opens only https links outside the app', () => {
    expect(classifyLink('https://example.com/a?b=1', '')).toEqual({
      kind: 'external',
      url: 'https://example.com/a?b=1',
    });
    for (const href of [
      'http://example.com',
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      'data:text/html,<script>',
      'file:///etc/passwd',
      'mailto:a@b.c',
      'vbscript:x',
      '//example.com/x',
      'https://user:pass@example.com/',
      'https://exa mple.com',
      'https:\\\\example.com',
      '#anchor',
      '',
    ]) {
      expect(classifyLink(href, '').kind).toBe('inert');
    }
  });

  it('resolves relative links inside the repository only', () => {
    expect(classifyLink('docs/guide.md', '')).toEqual({ kind: 'repo-file', path: 'docs/guide.md' });
    expect(classifyLink('./guide.md#top', 'docs')).toEqual({
      kind: 'repo-file',
      path: 'docs/guide.md',
    });
    expect(classifyLink('../README.md', 'docs')).toEqual({ kind: 'repo-file', path: 'README.md' });
    expect(classifyLink('/src/a.ts', 'docs')).toEqual({ kind: 'repo-file', path: 'src/a.ts' });
    expect(classifyLink('src/', '')).toEqual({ kind: 'repo-dir', path: 'src' });
    expect(classifyLink('.', 'docs')).toEqual({ kind: 'repo-dir', path: 'docs' });
  });

  it('never lets a relative link leave the repository root', () => {
    for (const href of [
      '../x',
      '../../x',
      'a/../../x',
      '%2e%2e/x',
      '..%2fx',
      'a%5cb',
      'a\\b',
      '%00',
    ]) {
      expect(classifyLink(href, '').kind).toBe('inert');
    }
    expect(classifyLink('../../x', 'docs').kind).toBe('inert');
  });
});
