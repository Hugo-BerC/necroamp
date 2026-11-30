import { useStore } from 'zustand';
import { STRINGS } from '@renderer/app/strings/en';
import { useNecrogitStore } from './use-necrogit';
import styles from './necrogit.module.css';

/** Path of the focused folder or file. Every ancestor is a button that opens that folder. */
export function Breadcrumbs() {
  const store = useNecrogitStore();
  const selection = useStore(store, (s) => s.selection);
  const focusPath = useStore(store, (s) => s.focusPath);
  if (selection === null) return null;
  const parts = focusPath === '' ? [] : focusPath.split('/');
  return (
    <nav
      className={styles.breadcrumbs}
      aria-label={STRINGS.necrogit.breadcrumbs.label}
      data-part="necrogit-breadcrumbs"
    >
      <ol>
        <li>
          {parts.length === 0 ? (
            <span aria-current="page">{selection.repo}</span>
          ) : (
            <button
              type="button"
              className={styles.crumb}
              onClick={() => {
                void store.getState().focusDir('');
              }}
            >
              {selection.repo}
            </button>
          )}
        </li>
        {parts.map((part, index) => {
          const path = parts.slice(0, index + 1).join('/');
          const last = index === parts.length - 1;
          return (
            <li key={path}>
              <span aria-hidden="true" className={styles.crumbSeparator}>
                /
              </span>
              {last ? (
                <span aria-current="page">{part}</span>
              ) : (
                <button
                  type="button"
                  className={styles.crumb}
                  onClick={() => {
                    void store.getState().focusDir(path);
                  }}
                >
                  {part}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
