import type { DirEntry, DirListing } from '@shared/github';
import type { Slice, UiError } from '@renderer/stores/necrogit-store';

/** One visible row of the lazy file tree. Pure data, so the flattening is unit tested. */
export type TreeRow =
  | {
      readonly kind: 'entry';
      readonly key: string;
      readonly level: number;
      readonly entry: DirEntry;
      readonly expanded: boolean;
      /** 1-based position among siblings and sibling count, for `aria-posinset`/`aria-setsize`. */
      readonly position: number;
      readonly size: number;
    }
  | {
      readonly kind: 'loading' | 'empty' | 'truncated';
      readonly key: string;
      readonly level: number;
      readonly dir: string;
    }
  | {
      readonly kind: 'error';
      readonly key: string;
      readonly level: number;
      readonly dir: string;
      readonly error: UiError;
    };

export const MAX_TREE_ROWS = 4000;

/**
 * Flattens the loaded part of the repository into visible rows. A directory that is expanded but
 * not loaded shows a loading row. The result is bounded by `MAX_TREE_ROWS`.
 */
export function buildTreeRows(
  dirs: Readonly<Record<string, Slice<DirListing>>>,
  expanded: readonly string[],
): readonly TreeRow[] {
  const open = new Set(expanded);
  const rows: TreeRow[] = [];

  const visit = (path: string, level: number): void => {
    if (rows.length >= MAX_TREE_ROWS) return;
    const slice = dirs[path];
    if (
      slice === undefined ||
      slice.status === 'idle' ||
      (slice.status === 'loading' && slice.data === null)
    ) {
      rows.push({ kind: 'loading', key: `s:${path}:loading`, level, dir: path });
      return;
    }
    if (slice.status === 'error' && slice.error !== null) {
      rows.push({ kind: 'error', key: `s:${path}:error`, level, dir: path, error: slice.error });
      return;
    }
    const listing = slice.data;
    if (listing === null || listing.entries.length === 0) {
      rows.push({ kind: 'empty', key: `s:${path}:empty`, level, dir: path });
      return;
    }
    const total = listing.entries.length;
    listing.entries.forEach((entry, index) => {
      if (rows.length >= MAX_TREE_ROWS) return;
      const isOpen = entry.type === 'dir' && open.has(entry.path);
      rows.push({
        kind: 'entry',
        key: `${entry.type === 'dir' ? 'd' : 'f'}:${entry.path}`,
        level,
        entry,
        expanded: isOpen,
        position: index + 1,
        size: total,
      });
      if (isOpen) visit(entry.path, level + 1);
    });
    if (listing.truncated) {
      rows.push({ kind: 'truncated', key: `s:${path}:truncated`, level, dir: path });
    }
  };

  visit('', 1);
  return rows;
}

/** Index of the parent entry row of `rows[index]`, or `-1` at the top level. */
export function parentRowIndex(rows: readonly TreeRow[], index: number): number {
  const row = rows[index];
  if (row === undefined) return -1;
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const candidate = rows[cursor];
    if (candidate !== undefined && candidate.level < row.level) return cursor;
  }
  return -1;
}
