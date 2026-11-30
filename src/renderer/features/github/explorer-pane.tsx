import { useEffect, useState, type FormEvent } from 'react';
import { useStore } from 'zustand';
import type { RepoSummary } from '@shared/github';
import { STRINGS } from '@renderer/app/strings/en';
import { FileTree } from './file-tree';
import { formatCount, formatTimestamp } from './format';
import { EmptyState, ErrorState, LoadingState, StaleBadge } from './states';
import { useNecrogitStore } from './use-necrogit';
import styles from './necrogit.module.css';

const T = STRINGS.necrogit;

function RepoRow({ repo }: { readonly repo: RepoSummary }) {
  const store = useNecrogitStore();
  const name = `${repo.owner}/${repo.name}`;
  return (
    <li className={styles.repoItem}>
      <button
        type="button"
        className={styles.repoButton}
        aria-label={T.explorer.openRepo(name)}
        onClick={() => {
          void store.getState().selectRepo(repo.owner, repo.name);
        }}
      >
        <span className={styles.repoName}>{name}</span>
        <span className={styles.repoDescription}>{repo.description ?? ''}</span>
        <span className={styles.repoMeta}>
          {repo.isPrivate ? <span className={styles.badge}>{T.explorer.privateBadge}</span> : null}
          {repo.isFork ? <span className={styles.badge}>{T.explorer.forkBadge}</span> : null}
          {repo.isArchived ? (
            <span className={styles.badge}>{T.explorer.archivedBadge}</span>
          ) : null}
          {repo.language === null ? null : <span>{repo.language}</span>}
          <span>{T.explorer.stars(formatCount(repo.stars))}</span>
          <span>{T.explorer.updated(formatTimestamp(repo.updatedAt, '—').slice(0, 10))}</span>
        </span>
      </button>
    </li>
  );
}

function RepoList({ mode }: { readonly mode: 'search' | 'mine' }) {
  const store = useNecrogitStore();
  const slice = useStore(store, (s) => (mode === 'search' ? s.search : s.myRepos));
  const retry = (): void => {
    void (mode === 'search' ? store.getState().runSearch() : store.getState().loadMyRepos());
  };
  if (slice.status === 'idle') {
    return (
      <EmptyState>{mode === 'search' ? T.explorer.searchHint : T.explorer.mineHint}</EmptyState>
    );
  }
  if (slice.status === 'loading') return <LoadingState />;
  if (slice.status === 'error' && slice.error !== null)
    return <ErrorState error={slice.error} onRetry={retry} />;
  if (slice.status === 'empty') {
    return (
      <EmptyState>{mode === 'search' ? T.explorer.noResults : T.explorer.mineEmpty}</EmptyState>
    );
  }
  const loadMore = (): void => {
    void (mode === 'search'
      ? store.getState().loadMoreSearch()
      : store.getState().loadMoreMyRepos());
  };
  return (
    <>
      <StaleBadge stale={slice.stale} />
      <ul className={styles.repoList} aria-label={T.explorer.resultsLabel}>
        {slice.items.map((repo) => (
          <RepoRow key={`${repo.owner}/${repo.name}`} repo={repo} />
        ))}
      </ul>
      {slice.hasNext ? (
        <button
          type="button"
          className={styles.button}
          onClick={loadMore}
          disabled={slice.loadingMore}
        >
          {slice.loadingMore ? T.loadingMore : T.loadMore}
        </button>
      ) : null}
    </>
  );
}

/** Repository chooser: owner/name entry, search, and the signed-in user's repositories. */
function Chooser() {
  const store = useNecrogitStore();
  const auth = useStore(store, (s) => s.auth);
  const listMode = useStore(store, (s) => s.listMode);
  const query = useStore(store, (s) => s.query);
  const signedIn = auth?.status === 'signedIn';
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    if (listMode === 'mine' && signedIn && store.getState().myRepos.status === 'idle') {
      void store.getState().loadMyRepos();
    }
  }, [listMode, signedIn, store]);

  const openRepo = (event: FormEvent): void => {
    event.preventDefault();
    void store
      .getState()
      .selectRepoFromText(text)
      .then((ok) => {
        setInvalid(!ok);
      });
  };
  const search = (event: FormEvent): void => {
    event.preventDefault();
    void store.getState().runSearch();
  };

  return (
    <div className={styles.chooser} data-part="necrogit-chooser">
      <form onSubmit={openRepo} className={styles.formRow}>
        <label className={styles.field}>
          <span>{T.explorer.ownerRepoLabel}</span>
          <input
            type="text"
            className={styles.input}
            value={text}
            placeholder={T.explorer.ownerRepoPlaceholder}
            maxLength={300}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={invalid}
            aria-describedby={invalid ? 'necrogit-input-error' : undefined}
            onChange={(event) => {
              setText(event.target.value);
              setInvalid(false);
            }}
          />
        </label>
        <button type="submit" className={styles.button}>
          {T.explorer.open}
        </button>
      </form>
      {invalid ? (
        <p id="necrogit-input-error" role="alert" className={styles.state}>
          {T.explorer.invalidInput}
        </p>
      ) : null}

      <div role="group" aria-label={T.explorer.modeLabel} className={styles.segmented}>
        <button
          type="button"
          className={styles.segment}
          aria-pressed={listMode === 'search'}
          onClick={() => {
            store.getState().setListMode('search');
          }}
        >
          {T.explorer.modeSearch}
        </button>
        {signedIn ? (
          <button
            type="button"
            className={styles.segment}
            aria-pressed={listMode === 'mine'}
            onClick={() => {
              store.getState().setListMode('mine');
            }}
          >
            {T.explorer.modeMine}
          </button>
        ) : null}
      </div>

      {listMode === 'search' || !signedIn ? (
        <>
          <form onSubmit={search} className={styles.formRow} role="search">
            <label className={styles.field}>
              <span>{T.explorer.searchLabel}</span>
              <input
                type="search"
                className={styles.input}
                value={query}
                placeholder={T.explorer.searchPlaceholder}
                maxLength={256}
                autoComplete="off"
                spellCheck={false}
                onChange={(event) => {
                  store.getState().setQuery(event.target.value);
                }}
              />
            </label>
            <button type="submit" className={styles.button} disabled={query.trim() === ''}>
              {T.explorer.search}
            </button>
          </form>
          <RepoList mode="search" />
        </>
      ) : (
        <RepoList mode="mine" />
      )}
    </div>
  );
}

/** Selected repository: metadata, branch picker, refresh and the lazy tree. */
function RepoBrowser() {
  const store = useNecrogitStore();
  const selection = useStore(store, (s) => s.selection);
  const repo = useStore(store, (s) => s.repo);
  const ref = useStore(store, (s) => s.ref);
  const branches = useStore(store, (s) => s.branches);
  const dirs = useStore(store, (s) => s.dirs);
  if (selection === null) return null;
  const name = `${selection.owner}/${selection.repo}`;
  const detail = repo.data;
  const root = dirs[''];
  const branchNames = [
    ...new Set([...(ref === null ? [] : [ref]), ...branches.items.map((b) => b.name)]),
  ];

  return (
    <div className={styles.browser} data-part="necrogit-repo">
      <div className={styles.repoHeader}>
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            store.getState().clearRepo();
          }}
        >
          {T.repo.back}
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            void store.getState().refresh();
          }}
          data-part="necrogit-refresh"
        >
          {T.refresh}
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            void store
              .getState()
              .openLink({ kind: 'repo', owner: selection.owner, repo: selection.repo });
          }}
        >
          {T.repo.openOnGithub}
        </button>
      </div>
      <h3 className={styles.repoTitle}>{name}</h3>
      {repo.status === 'loading' && detail === null ? <LoadingState /> : null}
      {repo.status === 'error' && repo.error !== null ? (
        <ErrorState
          error={repo.error}
          onRetry={() => {
            void store.getState().selectRepo(selection.owner, selection.repo);
          }}
        />
      ) : null}
      {repo.status === 'error' && repo.error?.code === 'NOT_FOUND' ? (
        <p className={styles.state}>{T.repo.notFound}</p>
      ) : null}
      {detail === null ? null : (
        <section className={styles.meta} aria-label={T.repo.metadata} data-part="necrogit-meta">
          <p>{detail.description ?? T.repo.noDescription}</p>
          <ul className={styles.metaLine}>
            {detail.language === null ? null : <li>{T.repo.language(detail.language)}</li>}
            {detail.license === null ? null : <li>{T.repo.license(detail.license)}</li>}
            <li>{T.explorer.stars(formatCount(detail.stars))}</li>
            <li>{T.repo.forks(formatCount(detail.forks))}</li>
            <li>{T.repo.issues(formatCount(detail.openIssues))}</li>
            {detail.pushedAt === null ? null : (
              <li>{T.repo.pushed(formatTimestamp(detail.pushedAt, '—'))}</li>
            )}
          </ul>
          <ul className={styles.metaLine}>
            {detail.isPrivate ? <li className={styles.badge}>{T.explorer.privateBadge}</li> : null}
            {detail.isArchived ? (
              <li className={styles.badge}>{T.explorer.archivedBadge}</li>
            ) : null}
            <li>{T.repo.defaultBranch(detail.defaultBranch)}</li>
          </ul>
        </section>
      )}
      <StaleBadge stale={repo.stale} />
      {ref === null ? null : (
        <label className={styles.field}>
          <span>{T.repo.branch}</span>
          <select
            className={styles.input}
            value={ref}
            onFocus={() => {
              void store.getState().loadBranches();
            }}
            onChange={(event) => {
              if (event.target.value === '__more__') {
                void store.getState().loadBranches();
              } else {
                void store.getState().selectRef(event.target.value);
              }
            }}
          >
            {branchNames.map((branch) => (
              <option key={branch} value={branch}>
                {branch}
              </option>
            ))}
            {branches.status === 'loading' ? (
              <option disabled>{T.repo.branchLoading}</option>
            ) : null}
            {branches.hasNext ? <option value="__more__">{T.repo.branchesMore}</option> : null}
          </select>
        </label>
      )}
      {branches.status === 'error' && branches.error !== null ? (
        <ErrorState
          error={branches.error}
          onRetry={() => {
            void store.getState().loadBranches();
          }}
        />
      ) : null}
      {detail?.isEmpty === true ? <EmptyState>{T.repo.empty}</EmptyState> : null}
      {detail?.isEmpty !== true &&
      root?.status === 'error' &&
      root.error !== null &&
      repo.status !== 'error' ? (
        <ErrorState
          error={root.error}
          onRetry={() => {
            void store.getState().retryDir('');
          }}
        />
      ) : null}
      {detail?.isEmpty !== true &&
      (root?.status === 'ok' || root?.status === 'empty' || root?.status === 'loading') ? (
        <FileTree />
      ) : null}
    </div>
  );
}

export function ExplorerPane() {
  const store = useNecrogitStore();
  const selection = useStore(store, (s) => s.selection);
  return (
    <section
      className={styles.pane}
      aria-labelledby="necrogit-explorer-heading"
      data-pane="explorer"
      data-part="necrogit-explorer"
    >
      <div className={styles.paneHeader}>
        <h2 id="necrogit-explorer-heading">{T.explorer.heading}</h2>
      </div>
      <div className={styles.paneBody}>{selection === null ? <Chooser /> : <RepoBrowser />}</div>
    </section>
  );
}
