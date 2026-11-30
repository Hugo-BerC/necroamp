import { useEffect, useRef } from 'react';
import { useStore } from 'zustand';
import { STRINGS } from '@renderer/app/strings/en';
import { ActionsPane } from './actions-pane';
import { AuthControl } from './auth-control';
import { Breadcrumbs } from './breadcrumbs';
import { ExplorerPane } from './explorer-pane';
import { NoticeBar } from './notice-bar';
import { useNecrogitStore, useWorkspaceStore } from './use-necrogit';
import { ViewerPane } from './viewer-pane';
import type { Panel } from '@renderer/stores/necrogit-store';
import styles from './necrogit.module.css';

const T = STRINGS.necrogit;
const PANELS: readonly Panel[] = ['explorer', 'viewer', 'actions'];

/**
 * The NecroGit workspace (ADR 0014). It replaces the player grid while open. The player tree
 * stays mounted, so audio is never touched. All state is in the NecroGit store, so closing the
 * workspace or switching skins keeps it. Styled only through CSS custom properties.
 */
export function NecrogitWorkspace() {
  const store = useNecrogitStore();
  const workspace = useWorkspaceStore();
  const panel = useStore(store, (s) => s.panel);
  const bridge = useStore(store, (s) => s.bridge);
  const auth = useStore(store, (s) => s.auth);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Focus enters the workspace when it opens (the shell returns focus to the launcher on close).
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section
      className={styles.workspace}
      aria-labelledby="necrogit-heading"
      data-part="necrogit"
      data-panel={panel}
    >
      <header className={styles.header} data-part="necrogit-header">
        <h1 id="necrogit-heading" ref={headingRef} tabIndex={-1} className={styles.title}>
          {T.name}
        </h1>
        <p className={styles.hint}>{T.optionalNote}</p>
        <nav className={styles.tabs} aria-label={T.tabsLabel}>
          {PANELS.map((id) => (
            <button
              key={id}
              type="button"
              className={styles.tab}
              aria-current={panel === id ? 'true' : undefined}
              onClick={() => {
                store.getState().setPanel(id);
              }}
            >
              {T.tabs[id]}
            </button>
          ))}
        </nav>
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            workspace.getState().close();
          }}
          title={`${T.closeHint} ${T.shortcut}`}
          data-part="necrogit-close"
        >
          {T.close}
        </button>
      </header>
      {bridge === 'unavailable' ? (
        <p className={styles.state} role="status">
          {T.unavailable}
        </p>
      ) : null}
      <NoticeBar />
      {auth === null ? null : <AuthControl />}
      <Breadcrumbs />
      <div className={styles.panes}>
        <ExplorerPane />
        <ViewerPane />
        <ActionsPane />
      </div>
    </section>
  );
}
