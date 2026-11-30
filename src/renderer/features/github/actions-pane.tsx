import { useEffect } from 'react';
import { useStore } from 'zustand';
import type { RunCategory, WorkflowRun } from '@shared/github';
import { STRINGS } from '@renderer/app/strings/en';
import { formatTimestamp } from './format';
import { EmptyState, ErrorState, LoadingState, StaleBadge } from './states';
import { useNecrogitStore } from './use-necrogit';
import styles from './necrogit.module.css';

const T = STRINGS.necrogit.actions;

/** Shape and text carry the status, so it does not depend on color alone. */
const GLYPHS: Readonly<Record<RunCategory, string>> = {
  queued: '○',
  inProgress: '◐',
  success: '✔',
  failure: '✖',
  cancelled: '⊘',
  other: '•',
};

export function RunStatusBadge({ run }: { readonly run: WorkflowRun }) {
  return (
    <span className={styles.runStatus} data-status={run.category} data-part="necrogit-run-status">
      <span aria-hidden="true" className={styles.runGlyph}>
        {GLYPHS[run.category]}
      </span>
      <span>{T.status[run.category]}</span>
    </span>
  );
}

function RunRow({
  run,
  owner,
  repo,
}: {
  readonly run: WorkflowRun;
  readonly owner: string;
  readonly repo: string;
}) {
  const store = useNecrogitStore();
  const title = T.runName(run.name, run.runNumber);
  return (
    <li className={styles.run} data-status={run.category} data-part="necrogit-run">
      <div className={styles.runHead}>
        <RunStatusBadge run={run} />
        <span className={styles.runName}>{title}</span>
      </div>
      {run.title === '' ? null : <p className={styles.runTitle}>{run.title}</p>}
      <p className={styles.runMeta}>
        <span>{run.branch === null ? T.noBranch : T.branch(run.branch)}</span>
        <span>{T.event(run.event)}</span>
        <span>{T.when(formatTimestamp(run.createdAt, '—'))}</span>
        {run.conclusion === null ? null : <span>{T.conclusion(run.conclusion)}</span>}
      </p>
      <button
        type="button"
        className={styles.button}
        aria-label={T.openRunNamed(title)}
        onClick={() => {
          void store.getState().openLink({ kind: 'run', owner, repo, runId: run.id });
        }}
      >
        {T.openRun}
      </button>
    </li>
  );
}

/** Read-only run list with a workflow filter. There is no dispatch, cancel or rerun. */
export function ActionsPane() {
  const store = useNecrogitStore();
  const selection = useStore(store, (s) => s.selection);
  const workflows = useStore(store, (s) => s.workflows);
  const runs = useStore(store, (s) => s.runs);
  const filter = useStore(store, (s) => s.workflowFilter);
  const branchOnly = useStore(store, (s) => s.branchOnly);
  const ref = useStore(store, (s) => s.ref);

  // Load lazily: runs are requested when the repository is selected and the pane is mounted.
  useEffect(() => {
    if (selection !== null) void store.getState().loadActions();
  }, [store, selection]);

  const body = (() => {
    if (selection === null) return <EmptyState>{T.selectRepo}</EmptyState>;
    if (runs.status === 'idle' || (runs.status === 'loading' && runs.items.length === 0)) {
      return <LoadingState />;
    }
    if (runs.status === 'error' && runs.error !== null) {
      return (
        <ErrorState
          error={runs.error}
          onRetry={() => {
            void store.getState().refreshActions();
          }}
        />
      );
    }
    if (runs.status === 'empty') {
      return <EmptyState>{workflows.status === 'empty' ? T.noWorkflows : T.none}</EmptyState>;
    }
    return (
      <>
        <StaleBadge stale={runs.stale} />
        <ul
          className={styles.runList}
          aria-label={T.listLabel}
          aria-busy={runs.status === 'loading'}
        >
          {runs.items.map((run) => (
            <RunRow key={run.id} run={run} owner={selection.owner} repo={selection.repo} />
          ))}
        </ul>
        {runs.hasNext ? (
          <button
            type="button"
            className={styles.button}
            disabled={runs.loadingMore}
            onClick={() => {
              void store.getState().loadMoreRuns();
            }}
          >
            {runs.loadingMore ? STRINGS.necrogit.loadingMore : STRINGS.necrogit.loadMore}
          </button>
        ) : null}
      </>
    );
  })();

  return (
    <section
      className={styles.pane}
      aria-labelledby="necrogit-actions-heading"
      data-pane="actions"
      data-part="necrogit-actions"
    >
      <div className={styles.paneHeader}>
        <h2 id="necrogit-actions-heading">{T.heading}</h2>
        <button
          type="button"
          className={styles.button}
          disabled={selection === null}
          onClick={() => {
            void store.getState().refreshActions();
          }}
          data-part="necrogit-actions-refresh"
        >
          {STRINGS.necrogit.refresh}
        </button>
      </div>
      <div className={styles.paneBody}>
        <p className={styles.hint}>{T.readOnly}</p>
        {selection === null ? null : (
          <div className={styles.filters}>
            <label className={styles.field}>
              <span>{T.workflowLabel}</span>
              <select
                className={styles.input}
                value={filter === null ? '' : String(filter)}
                onChange={(event) => {
                  const value = event.target.value;
                  void store.getState().setWorkflowFilter(value === '' ? null : Number(value));
                }}
              >
                <option value="">{T.allWorkflows}</option>
                {(workflows.data ?? []).map((workflow) => (
                  <option key={workflow.id} value={String(workflow.id)}>
                    {workflow.name}
                  </option>
                ))}
              </select>
            </label>
            {ref === null ? null : (
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={branchOnly}
                  onChange={(event) => {
                    void store.getState().setBranchOnly(event.target.checked);
                  }}
                />
                <span>{T.branchOnly(ref)}</span>
              </label>
            )}
          </div>
        )}
        {workflows.status === 'error' && workflows.error !== null ? (
          <ErrorState
            error={workflows.error}
            onRetry={() => {
              void store.getState().refreshActions();
            }}
          />
        ) : null}
        {body}
      </div>
    </section>
  );
}
