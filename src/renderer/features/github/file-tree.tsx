import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useStore } from 'zustand';
import { STRINGS } from '@renderer/app/strings/en';
import { formatBytes } from './format';
import { buildTreeRows, parentRowIndex, type TreeRow } from './tree-rows';
import { useNecrogitStore } from './use-necrogit';
import styles from './necrogit.module.css';

const T = STRINGS.necrogit;

function glyph(row: TreeRow): string {
  if (row.kind !== 'entry') return '';
  switch (row.entry.type) {
    case 'dir':
      return row.expanded ? '▾' : '▸';
    case 'symlink':
      return '↪';
    case 'submodule':
      return '◈';
    default:
      return '·';
  }
}

function rowLabel(row: TreeRow): string {
  switch (row.kind) {
    case 'entry':
      return row.entry.name;
    case 'loading':
      return T.tree.loadingDir;
    case 'empty':
      return T.tree.empty;
    case 'truncated':
      return T.tree.truncated;
    case 'error':
      return `${STRINGS.necrogit.errors[row.error.code]} ${T.retry}`;
  }
}

/**
 * Lazy file tree (WAI-ARIA tree pattern with a roving tabindex). Folders load when they are
 * first expanded. Keys: Up, Down, Home, End move; Right expands or enters; Left collapses or goes
 * to the parent; Enter and Space open a file or toggle a folder.
 */
export function FileTree() {
  const store = useNecrogitStore();
  const dirs = useStore(store, (s) => s.dirs);
  const expanded = useStore(store, (s) => s.expanded);
  const openPath = useStore(store, (s) => s.openPath);
  const scrollTop = useStore(store, (s) => s.scroll['tree']);
  const rows = useMemo(() => buildTreeRows(dirs, expanded), [dirs, expanded]);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const focusKey = useRef<string | null>(null);

  const activeIndex = Math.max(
    0,
    rows.findIndex((row) => row.key === activeKey),
  );

  // Restore the scroll position when the workspace is reopened, and save it when it closes.
  useEffect(() => {
    const element = containerRef.current;
    if (element !== null && scrollTop !== undefined) element.scrollTop = scrollTop;
    return () => {
      if (element !== null) store.getState().saveScroll('tree', element.scrollTop);
    };
    // Only on mount and unmount: the saved value must not feed back into the scroll position.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Moves DOM focus to the row chosen by the last key press, after the rows were rendered.
  useEffect(() => {
    if (focusKey.current === null) return;
    const target = containerRef.current?.querySelector<HTMLElement>(
      `[data-row-key="${CSS.escape(focusKey.current)}"]`,
    );
    focusKey.current = null;
    target?.focus();
  });

  const activate = (row: TreeRow): void => {
    const state = store.getState();
    if (row.kind === 'error') {
      void state.retryDir(row.dir);
      return;
    }
    if (row.kind !== 'entry') return;
    if (row.entry.type === 'dir') {
      void state.toggleDir(row.entry.path);
    } else if (row.entry.type === 'file') {
      void state.openFile(row.entry.path);
    }
  };

  const move = (index: number): void => {
    const target = rows[Math.min(rows.length - 1, Math.max(0, index))];
    if (target === undefined) return;
    setActiveKey(target.key);
    focusKey.current = target.key;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, index: number): void => {
    const row = rows[index];
    if (row === undefined) return;
    switch (event.key) {
      case 'ArrowDown':
        move(index + 1);
        break;
      case 'ArrowUp':
        move(index - 1);
        break;
      case 'Home':
        move(0);
        break;
      case 'End':
        move(rows.length - 1);
        break;
      case 'ArrowRight':
        if (row.kind === 'entry' && row.entry.type === 'dir') {
          if (row.expanded) move(index + 1);
          else activate(row);
        }
        break;
      case 'ArrowLeft':
        if (row.kind === 'entry' && row.entry.type === 'dir' && row.expanded) {
          activate(row);
        } else {
          const parent = parentRowIndex(rows, index);
          if (parent >= 0) move(parent);
        }
        break;
      case 'Enter':
      case ' ':
        activate(row);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  return (
    <div
      ref={containerRef}
      className={styles.tree}
      role="tree"
      aria-label={T.tree.label}
      data-part="necrogit-tree"
    >
      {rows.map((row, index) => {
        const isEntry = row.kind === 'entry';
        const selected = isEntry && row.entry.path === openPath;
        return (
          <div
            key={row.key}
            className={styles.treeRow}
            role="treeitem"
            data-row-key={row.key}
            data-kind={row.kind}
            data-type={isEntry ? row.entry.type : undefined}
            data-selected={selected ? 'true' : undefined}
            aria-level={row.level}
            aria-posinset={isEntry ? row.position : undefined}
            aria-setsize={isEntry ? row.size : undefined}
            aria-expanded={isEntry && row.entry.type === 'dir' ? row.expanded : undefined}
            aria-selected={isEntry && row.entry.type === 'file' ? selected : undefined}
            aria-disabled={
              row.kind === 'loading' || row.kind === 'empty' || row.kind === 'truncated'
                ? true
                : undefined
            }
            tabIndex={index === activeIndex ? 0 : -1}

            onFocus={() => {
              setActiveKey(row.key);
            }}
            onClick={() => {
              setActiveKey(row.key);
              activate(row);
            }}
            onKeyDown={(event) => {
              onKeyDown(event, index);
            }}
          >
            <span className={styles.treeGlyph} aria-hidden="true">
              {glyph(row)}
            </span>
            <span className={styles.treeName}>{rowLabel(row)}</span>
            {isEntry ? (
              <span className={styles.treeMeta}>
                {row.entry.type === 'symlink' || row.entry.type === 'submodule' ? (
                  <span className={styles.visuallyHidden}>
                    {row.entry.type === 'symlink' ? T.tree.symlink : T.tree.submodule}
                  </span>
                ) : null}
                {row.entry.type === 'file' ? formatBytes(row.entry.size) : ''}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
