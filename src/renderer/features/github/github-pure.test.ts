import { describe, expect, it } from 'vitest';
import { entry, listing } from '@renderer/stores/necrogit-fixtures.test.support';
import type { Slice } from '@renderer/stores/necrogit-store';
import type { DirListing } from '@shared/github';
import { formatBytes, formatCount, formatCountdown, formatTimestamp, secondsUntil } from './format';
import { kindFromColor, plainLines, splitLines } from './highlight';
import { detectLanguage, languageFromFence } from './language';
import { buildTreeRows, parentRowIndex } from './tree-rows';

const okSlice = (value: DirListing): Slice<DirListing> => ({
  status: value.empty ? 'empty' : 'ok',
  data: value,
  error: null,
  stale: false,
});

describe('detectLanguage', () => {
  it.each([
    ['index.ts', 'typescript'],
    ['App.TSX', 'tsx'],
    ['main.py', 'python'],
    ['Dockerfile', 'dockerfile'],
    ['Dockerfile.dev', 'dockerfile'],
    ['config.yml', 'yaml'],
    ['README.md', 'markdown'],
    ['.gitignore', 'ini'],
    ['archive.tar.gz', 'text'],
    ['LICENSE', 'text'],
    ['noext', 'text'],
    ['constructor', 'text'],
    ['__proto__', 'text'],
    ['a.constructor', 'text'],
  ])('%s -> %s', (name, language) => {
    expect(detectLanguage(name)).toBe(language);
  });

  it('maps fence info strings', () => {
    expect(languageFromFence('ts')).toBe('typescript');
    expect(languageFromFence('json title="x"')).toBe('json');
    expect(languageFromFence('console')).toBe('bash');
    expect(languageFromFence(undefined)).toBe('text');
    expect(languageFromFence('unknownlang')).toBe('text');
  });
});

describe('highlight helpers', () => {
  it('splits lines and drops one trailing break', () => {
    expect(splitLines('a\nb\n')).toEqual(['a', 'b']);
    expect(splitLines('a\r\nb')).toEqual(['a', 'b']);
    expect(splitLines('')).toEqual(['']);
    expect(splitLines('\n')).toEqual(['']);
  });

  it('builds plain lines', () => {
    expect(plainLines('x\ny')).toEqual([[{ text: 'x', kind: null }], [{ text: 'y', kind: null }]]);
  });

  it('maps css variable colors to token kinds only for known names', () => {
    expect(kindFromColor('var(--na-code-token-keyword)')).toBe('keyword');
    expect(kindFromColor('var(--na-code-token-string-expression)')).toBe('string-expression');
    expect(kindFromColor('var(--na-code-foreground)')).toBeNull();
    expect(kindFromColor('var(--na-code-token-evil)')).toBeNull();
    expect(kindFromColor('#ff0000')).toBeNull();
    expect(kindFromColor(undefined)).toBeNull();
  });
});

describe('format helpers', () => {
  it('formats bytes, counts and countdowns', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(-5)).toBe('0 B');
    expect(formatBytes(1536)).toBe('1.5 KiB');
    expect(formatBytes(1024 * 1024)).toBe('1.0 MiB');
    expect(formatBytes(Number.NaN)).toBe('0 B');
    expect(formatCount(999)).toBe('999');
    expect(formatCount(1500)).toBe('1.5k');
    expect(formatCount(12_000)).toBe('12k');
    expect(formatCount(2_000_000)).toBe('2M');
    expect(formatCount(-1)).toBe('0');
    expect(formatCountdown(65)).toBe('1:05');
    expect(formatCountdown(-4)).toBe('0:00');
    expect(secondsUntil(10_500, 10_000)).toBe(1);
    expect(secondsUntil(9_000, 10_000)).toBe(0);
  });

  it('formats a timestamp in local time and falls back for bad input', () => {
    expect(formatTimestamp('not a date', '—')).toBe('—');
    expect(formatTimestamp('2026-01-02T03:04:05Z', '—')).toMatch(/^2026-01-0[1-3] \d{2}:\d{2}$/);
  });
});

describe('buildTreeRows', () => {
  const root = listing('', [entry('docs', 'dir', 0), entry('a.ts')]);
  const docs = listing('docs', [entry('docs/b.md')]);

  it('shows a loading row before the root arrives', () => {
    const rows = buildTreeRows({}, []);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.kind).toBe('loading');
  });

  it('lists top-level entries and expands loaded folders', () => {
    const closed = buildTreeRows({ '': okSlice(root) }, []);
    expect(closed.map((r) => r.key)).toEqual(['d:docs', 'f:a.ts']);
    const open = buildTreeRows({ '': okSlice(root), docs: okSlice(docs) }, ['docs']);
    expect(open.map((r) => r.key)).toEqual(['d:docs', 'f:docs/b.md', 'f:a.ts']);
    expect(open[1]).toMatchObject({ level: 2 });
    expect(parentRowIndex(open, 1)).toBe(0);
    expect(parentRowIndex(open, 0)).toBe(-1);
  });

  it('shows loading, error and empty rows inside an expanded folder', () => {
    const loading = buildTreeRows({ '': okSlice(root) }, ['docs']);
    expect(loading.map((r) => r.kind)).toEqual(['entry', 'loading', 'entry']);
    const failed = buildTreeRows(
      {
        '': okSlice(root),
        docs: { status: 'error', data: null, error: { code: 'TIMEOUT' }, stale: false },
      },
      ['docs'],
    );
    expect(failed[1]?.kind).toBe('error');
    const empty = buildTreeRows({ '': okSlice(root), docs: okSlice(listing('docs', [])) }, [
      'docs',
    ]);
    expect(empty[1]?.kind).toBe('empty');
  });

  it('adds a truncated notice', () => {
    const rows = buildTreeRows({ '': okSlice({ ...root, truncated: true }) }, []);
    expect(rows.at(-1)?.kind).toBe('truncated');
  });
});
