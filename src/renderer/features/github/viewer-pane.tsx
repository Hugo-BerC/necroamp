import { useStore } from 'zustand';
import { STRINGS } from '@renderer/app/strings/en';
import type { UiError } from '@renderer/stores/necrogit-store';
import { MarkdownView } from './markdown-view';
import { SourceViewer } from './source-viewer';
import { EmptyState, ErrorState, LoadingState, StaleBadge } from './states';
import { useNecrogitStore } from './use-necrogit';
import styles from './necrogit.module.css';

const T = STRINGS.necrogit.viewer;

function ReadmeBody() {
  const store = useNecrogitStore();
  const readme = useStore(store, (s) => s.readme);
  const readmeDir = useStore(store, (s) => s.readmeDir);
  const retry = (): void => {
    store.getState().showReadme();
  };
  if (readme.status === 'loading' && readme.data === null) return <LoadingState />;
  if (readme.status === 'error' && readme.error !== null) {
    return <NotFoundAware error={readme.error} missing={T.noReadme} onRetry={retry} />;
  }
  const data = readme.data;
  if (data === null) return <EmptyState>{T.noReadme}</EmptyState>;
  if (data.kind !== 'text') return <SourceViewer file={data} />;
  return (
    <div className={styles.readme}>
      <StaleBadge stale={readme.stale} />
      <MarkdownView source={data.text} dir={readmeDir} />
    </div>
  );
}

/** A missing README is an empty state, not an error. */
function NotFoundAware({
  error,
  missing,
  onRetry,
}: {
  readonly error: UiError;
  readonly missing: string;
  readonly onRetry: () => void;
}) {
  return error.code === 'NOT_FOUND' ? (
    <EmptyState>{missing}</EmptyState>
  ) : (
    <ErrorState error={error} onRetry={onRetry} />
  );
}

function FileBody() {
  const store = useNecrogitStore();
  const file = useStore(store, (s) => s.file);
  const openPath = useStore(store, (s) => s.openPath);
  if (openPath === null) return <EmptyState>{T.noSelection}</EmptyState>;
  if (file.status === 'loading' && file.data === null) return <LoadingState />;
  if (file.status === 'error' && file.error !== null) {
    return (
      <ErrorState
        error={file.error}
        onRetry={() => {
          void store.getState().openFile(openPath);
        }}
      />
    );
  }
  if (file.data === null) return <LoadingState />;
  return (
    <>
      <StaleBadge stale={file.stale} />
      <SourceViewer file={file.data} />
    </>
  );
}

/** Viewer pane: README of the focused folder, or the open file. */
export function ViewerPane() {
  const store = useNecrogitStore();
  const viewer = useStore(store, (s) => s.viewer);
  const openPath = useStore(store, (s) => s.openPath);
  const selection = useStore(store, (s) => s.selection);
  return (
    <section
      className={styles.pane}
      aria-labelledby="necrogit-viewer-heading"
      data-pane="viewer"
      data-part="necrogit-viewer"
    >
      <div className={styles.paneHeader}>
        <h2 id="necrogit-viewer-heading">{T.heading}</h2>
        {selection === null ? null : (
          <div role="group" aria-label={T.modeLabel} className={styles.segmented}>
            <button
              type="button"
              className={styles.segment}
              aria-pressed={viewer === 'readme'}
              onClick={() => {
                store.getState().showReadme();
              }}
            >
              {T.readme}
            </button>
            <button
              type="button"
              className={styles.segment}
              aria-pressed={viewer === 'file'}
              disabled={openPath === null}
              onClick={() => {
                if (openPath !== null) void store.getState().openFile(openPath);
              }}
            >
              {T.file}
            </button>
          </div>
        )}
      </div>
      <div className={styles.paneBody}>
        {selection === null ? (
          <EmptyState>{STRINGS.necrogit.actions.selectRepo}</EmptyState>
        ) : viewer === 'file' ? (
          <FileBody />
        ) : (
          <ReadmeBody />
        )}
      </div>
    </section>
  );
}
