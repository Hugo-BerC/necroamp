import { createStore, type StoreApi } from 'zustand';
import {
  EMPTY_RATE_LIMIT_STATE,
  normalizeRepoPath,
  ownerSchema,
  parentPath,
  repoNameSchema,
  type AuthState,
  type Branch,
  type DataMeta,
  type DevicePrompt,
  type DirListing,
  type FileContent,
  type GithubErrorCode,
  type GithubState,
  type RateLimitState,
  type RepoDetail,
  type RepoSummary,
  type Workflow,
  type WorkflowRun,
} from '@shared/github';

/**
 * NecroGit renderer state (ADR 0014). It holds navigation and fetched data only. It never holds a
 * token or a client ID: the bridge does not deliver either. The store lives above the skin
 * provider, so closing the workspace or switching skins keeps everything in it.
 */

/** Error codes shown by the UI. The two extra codes come from the renderer adapter. */
/**
 * Renderer-only codes: INVALID_REQUEST (main rejected the payload), INVALID_RESPONSE (the
 * bridge answer failed validation) and FAILED (the bridge call itself threw).
 */
export type UiErrorCode =
  GithubErrorCode | 'UNAVAILABLE' | 'INVALID_REQUEST' | 'INVALID_RESPONSE' | 'FAILED';

export interface UiError {
  readonly code: UiErrorCode;
  /** Epoch milliseconds when a retry makes sense (rate limits). */
  readonly retryAt?: number;
}

export type ClientResult<T> =
  { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: UiError };

export interface Paged<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly hasNext: boolean;
  readonly meta: DataMeta;
}

interface Envelope {
  readonly requestId: string;
  readonly scope: string;
}

/** What the store needs from the bridge adapter. Tests pass a fake. Every method resolves. */
export interface GithubClient {
  readonly getState: () => Promise<ClientResult<GithubState>>;
  readonly onStateChanged: (listener: (state: GithubState) => void) => () => void;
  readonly searchRepos: (
    req: Envelope & { query: string; page: number },
  ) => Promise<ClientResult<Paged<RepoSummary>>>;
  readonly listMyRepos: (
    req: Envelope & { page: number },
  ) => Promise<ClientResult<Paged<RepoSummary>>>;
  readonly getRepo: (
    req: Envelope & { owner: string; repo: string; refresh?: boolean },
  ) => Promise<ClientResult<{ readonly repo: RepoDetail; readonly meta: DataMeta }>>;
  readonly listBranches: (
    req: Envelope & { owner: string; repo: string; page: number },
  ) => Promise<ClientResult<Paged<Branch>>>;
  readonly listDir: (
    req: Envelope & { owner: string; repo: string; ref: string; path: string; refresh?: boolean },
  ) => Promise<ClientResult<DirListing>>;
  readonly getFile: (
    req: Envelope & { owner: string; repo: string; ref: string; path: string; refresh?: boolean },
  ) => Promise<ClientResult<FileContent>>;
  readonly getReadme: (
    req: Envelope & { owner: string; repo: string; ref: string; dir: string; refresh?: boolean },
  ) => Promise<ClientResult<FileContent>>;
  readonly listWorkflows: (
    req: Envelope & { owner: string; repo: string; refresh?: boolean },
  ) => Promise<ClientResult<{ readonly items: readonly Workflow[]; readonly meta: DataMeta }>>;
  readonly listRuns: (
    req: Envelope & {
      owner: string;
      repo: string;
      workflowId?: number;
      branch?: string;
      page: number;
      refresh?: boolean;
    },
  ) => Promise<ClientResult<Paged<WorkflowRun>>>;
  readonly openLink: (
    target: ExternalTarget,
  ) => Promise<ClientResult<{ readonly opened: boolean }>>;
  readonly cancel: (requestId: string) => Promise<void>;
  readonly authStart: () => Promise<ClientResult<DevicePrompt>>;
  readonly authCancel: () => Promise<ClientResult<{ readonly ok: true }>>;
  readonly signOut: () => Promise<ClientResult<{ readonly ok: true }>>;
}

/** Structured targets only. The renderer never builds a GitHub URL (ADR 0013). */
export type ExternalTarget =
  | { readonly kind: 'url'; readonly url: string }
  | { readonly kind: 'repo'; readonly owner: string; readonly repo: string }
  | {
      readonly kind: 'file';
      readonly owner: string;
      readonly repo: string;
      readonly ref: string;
      readonly path: string;
    }
  | { readonly kind: 'run'; readonly owner: string; readonly repo: string; readonly runId: number }
  | { readonly kind: 'device-verification' };

export type SliceStatus = 'idle' | 'loading' | 'ok' | 'empty' | 'error';

export interface Slice<T> {
  readonly status: SliceStatus;
  readonly data: T | null;
  readonly error: UiError | null;
  /** The data came from the main-process cache because the network or rate limit blocked a refresh. */
  readonly stale: boolean;
}

export interface ListSlice<T> {
  readonly status: SliceStatus;
  readonly items: readonly T[];
  readonly page: number;
  readonly hasNext: boolean;
  readonly loadingMore: boolean;
  readonly error: UiError | null;
  readonly stale: boolean;
}

export type Panel = 'explorer' | 'viewer' | 'actions';
export type ViewerMode = 'file' | 'readme';
export type RepoListMode = 'search' | 'mine';

export interface RepoSelection {
  readonly owner: string;
  readonly repo: string;
}

export interface NecrogitState {
  readonly bridge: 'unknown' | 'ready' | 'unavailable';
  readonly auth: AuthState | null;
  readonly rateLimit: RateLimitState;
  readonly online: boolean;
  readonly authBusy: boolean;
  readonly authError: UiError | null;
  /** Narrow-layout tab. Wide layouts show all three panes. */
  readonly panel: Panel;
  readonly listMode: RepoListMode;
  readonly query: string;
  readonly search: ListSlice<RepoSummary>;
  readonly myRepos: ListSlice<RepoSummary>;
  readonly selection: RepoSelection | null;
  readonly repo: Slice<RepoDetail>;
  readonly branches: ListSlice<Branch>;
  readonly ref: string | null;
  /** Directory listings by repository path (`''` is the root). Loaded lazily. */
  readonly dirs: Readonly<Record<string, Slice<DirListing>>>;
  readonly expanded: readonly string[];
  /** Directory or file shown by the breadcrumbs. */
  readonly focusPath: string;
  readonly openPath: string | null;
  readonly file: Slice<FileContent>;
  readonly readmeDir: string;
  readonly readme: Slice<FileContent>;
  readonly viewer: ViewerMode;
  readonly workflows: Slice<readonly Workflow[]>;
  readonly runs: ListSlice<WorkflowRun>;
  readonly workflowFilter: number | null;
  readonly branchOnly: boolean;
  readonly scroll: Readonly<Record<string, number>>;
  /** Set when an external link was refused or failed. */
  readonly linkNotice: 'refused' | 'failed' | null;

  readonly init: () => Promise<void>;
  readonly dispose: () => void;
  readonly setPanel: (panel: Panel) => void;
  readonly setListMode: (mode: RepoListMode) => void;
  readonly setQuery: (query: string) => void;
  readonly runSearch: () => Promise<void>;
  readonly loadMoreSearch: () => Promise<void>;
  readonly loadMyRepos: () => Promise<void>;
  readonly loadMoreMyRepos: () => Promise<void>;
  /** Parses `owner/repo` or a github.com URL. Returns `false` for text that is not a repository. */
  readonly selectRepoFromText: (text: string) => Promise<boolean>;
  readonly selectRepo: (owner: string, repo: string) => Promise<void>;
  readonly clearRepo: () => void;
  readonly loadBranches: () => Promise<void>;
  readonly selectRef: (ref: string) => Promise<void>;
  readonly toggleDir: (path: string) => Promise<void>;
  readonly focusDir: (path: string) => Promise<void>;
  readonly retryDir: (path: string) => Promise<void>;
  readonly openFile: (path: string) => Promise<void>;
  readonly showReadme: () => void;
  readonly refresh: () => Promise<void>;
  readonly loadActions: () => Promise<void>;
  readonly refreshActions: () => Promise<void>;
  readonly loadMoreRuns: () => Promise<void>;
  readonly setWorkflowFilter: (id: number | null) => Promise<void>;
  readonly setBranchOnly: (value: boolean) => Promise<void>;
  readonly openLink: (target: ExternalTarget) => Promise<void>;
  readonly signIn: () => Promise<void>;
  readonly cancelSignIn: () => Promise<void>;
  readonly signOut: () => Promise<void>;
  readonly saveScroll: (key: string, top: number) => void;
  readonly dismissLinkNotice: () => void;
}

export type NecrogitStore = StoreApi<NecrogitState>;

export interface NecrogitStoreOptions {
  /** Request id factory. Defaults to `crypto.randomUUID`. Tests pass a counter. */
  readonly newId?: () => string;
}

/** Bounds the number of listings reloaded by one refresh (the main process also queues). */
const MAX_REFRESH_DIRS = 6;
const MAX_SCROLL_ENTRIES = 100;

const IDLE_SLICE: Slice<never> = Object.freeze({
  status: 'idle',
  data: null,
  error: null,
  stale: false,
});
const IDLE_LIST: ListSlice<never> = Object.freeze({
  status: 'idle',
  items: [],
  page: 0,
  hasNext: false,
  loadingMore: false,
  error: null,
  stale: false,
});

function idleSlice<T>(): Slice<T> {
  return IDLE_SLICE;
}
function idleList<T>(): ListSlice<T> {
  return IDLE_LIST;
}

function loadingSlice<T>(previous: Slice<T>): Slice<T> {
  return { status: 'loading', data: previous.data, error: null, stale: previous.stale };
}

function errorSlice<T>(error: UiError): Slice<T> {
  return { status: 'error', data: null, error, stale: false };
}

function okSlice<T>(data: T, empty: boolean, stale: boolean): Slice<T> {
  return { status: empty ? 'empty' : 'ok', data, error: null, stale };
}

function errorList<T>(error: UiError, keep: ListSlice<T>): ListSlice<T> {
  return {
    status: 'error',
    items: keep.page > 1 ? keep.items : [],
    page: keep.page > 1 ? keep.page - 1 : 0,
    hasNext: false,
    loadingMore: false,
    error,
    stale: false,
  };
}

function pagedList<T>(previous: ListSlice<T>, paged: Paged<T>, append: boolean): ListSlice<T> {
  const items = append ? [...previous.items, ...paged.items] : paged.items;
  return {
    status: items.length === 0 ? 'empty' : 'ok',
    items,
    page: paged.page,
    hasNext: paged.hasNext,
    loadingMore: false,
    error: null,
    stale: paged.meta.stale,
  };
}

/** Small stable hash for scope names. Scopes allow only `[A-Za-z0-9_.:-]`. */
function hashText(text: string): string {
  let hash = 5381;
  for (let index = 0; index < text.length; index += 1) {
    hash = ((hash << 5) + hash + text.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
}

const SCOPE_PATTERN = /^[A-Za-z0-9_.:-]{1,64}$/;

/**
 * Scope name for a request key. Keys embed repository paths (dir:src/main), whose /, spaces and
 * other characters are outside the scope alphabet, so those keys are reduced to the allowed
 * characters plus a hash of the full key to keep distinct paths in distinct scopes.
 */
export function scopeFor(key: string): string {
  if (SCOPE_PATTERN.test(key)) return key;
  return `:${hashText(key)}`;
}

const GITHUB_HOSTS: ReadonlySet<string> = new Set(['github.com', 'www.github.com']);

/**
 * Reads `owner/repo`, `github.com/owner/repo` or `https://github.com/owner/repo[/...]`. Pure. The
 * result is validated with the shared name schemas, so nothing unchecked reaches an IPC request.
 */
export function parseRepoInput(text: string): RepoSelection | null {
  let value = text.trim();
  if (value === '' || value.length > 300) {
    return null;
  }
  value = value.replace(/^https?:\/\//i, '');
  const segments = value.split('/').filter((part) => part !== '');
  const first = segments[0];
  if (first !== undefined && GITHUB_HOSTS.has(first.toLowerCase())) {
    segments.shift();
  }
  const owner = segments[0];
  let repo = segments[1];
  if (owner === undefined || repo === undefined) {
    return null;
  }
  if (repo.toLowerCase().endsWith('.git')) {
    repo = repo.slice(0, -4);
  }
  const parsedOwner = ownerSchema.safeParse(owner);
  const parsedRepo = repoNameSchema.safeParse(repo);
  if (!parsedOwner.success || !parsedRepo.success) {
    return null;
  }
  return { owner: parsedOwner.data, repo: parsedRepo.data };
}

/** Ancestor directories of a path, shallowest first, excluding the root and the path itself. */
export function ancestorPaths(path: string): readonly string[] {
  const parts = path === '' ? [] : path.split('/');
  const result: string[] = [];
  for (let index = 1; index < parts.length; index += 1) {
    result.push(parts.slice(0, index).join('/'));
  }
  return result;
}

const INITIAL_REPO_STATE = {
  repo: idleSlice<RepoDetail>(),
  branches: idleList<Branch>(),
  ref: null,
  dirs: {},
  expanded: [],
  focusPath: '',
  openPath: null,
  file: idleSlice<FileContent>(),
  readmeDir: '',
  readme: idleSlice<FileContent>(),
  viewer: 'readme',
  workflows: idleSlice<readonly Workflow[]>(),
  runs: idleList<WorkflowRun>(),
  workflowFilter: null,
  branchOnly: false,
} as const;

export function createNecrogitStore(
  client: GithubClient,
  options: NecrogitStoreOptions = {},
): NecrogitStore {
  const newId = options.newId ?? ((): string => crypto.randomUUID());
  const inflight = new Map<string, string>();
  let unsubscribe: (() => void) | null = null;
  /** Bumped when the repository or ref changes, so late answers for the old one are dropped. */
  let generation = 0;

  /**
   * Sends one request. A newer request with the same key supersedes (and best-effort cancels) the
   * older one. Returns `null` when this request was superseded or cancelled.
   */
  async function request<T>(
    key: string,
    send: (envelope: Envelope) => Promise<ClientResult<T>>,
  ): Promise<ClientResult<T> | null> {
    const previous = inflight.get(key);
    if (previous !== undefined) {
      void client.cancel(previous);
    }
    const requestId = newId();
    inflight.set(key, requestId);
    const generationAtStart = generation;
    const scope = scopeFor(key);
    const result = await send({ requestId, scope });
    if (inflight.get(key) !== requestId) {
      return null;
    }
    inflight.delete(key);
    if (generationAtStart !== generation && key !== 'search' && key !== 'mine') {
      return null;
    }
    return result;
  }

  /** Cancels every request tied to the current repository. Search and list requests stay. */
  function abortRepoRequests(): void {
    generation += 1;
    for (const [key, id] of [...inflight.entries()]) {
      if (key !== 'search' && key !== 'mine') {
        void client.cancel(id);
        inflight.delete(key);
      }
    }
  }

  return createStore<NecrogitState>()((set, get) => {
    const fail = (error: UiError | undefined): UiError => error ?? { code: 'FAILED' };

    function applyState(next: GithubState): void {
      const wasSignedIn = get().auth?.status === 'signedIn';
      const nowSignedIn = next.auth.status === 'signedIn';
      set({
        auth: next.auth,
        rateLimit: next.rateLimit,
        online: next.online,
        authBusy: next.auth.status === 'pending' ? get().authBusy : false,
        ...(wasSignedIn && !nowSignedIn
          ? { myRepos: idleList<RepoSummary>(), listMode: 'search' as const }
          : {}),
      });
    }

    async function loadDir(path: string, refresh: boolean): Promise<void> {
      const { selection, ref } = get();
      if (selection === null || ref === null) return;
      const current = get().dirs[path] ?? idleSlice<DirListing>();
      set({ dirs: { ...get().dirs, [path]: loadingSlice(current) } });
      const result = await request(`dir:${path === '' ? 'root' : path}`, (envelope) =>
        client.listDir({ ...envelope, ...selection, ref, path, refresh }),
      );
      if (result === null) return;
      const slice = result.ok
        ? okSlice(result.data, result.data.empty, result.data.meta.stale)
        : errorSlice<DirListing>(result.error);
      set({ dirs: { ...get().dirs, [path]: slice } });
    }

    async function loadReadme(dir: string, refresh: boolean): Promise<void> {
      const { selection, ref } = get();
      if (selection === null || ref === null) return;
      set({ readmeDir: dir, readme: loadingSlice(get().readme) });
      const result = await request('readme', (envelope) =>
        client.getReadme({ ...envelope, ...selection, ref, dir, refresh }),
      );
      if (result === null) return;
      set({
        readme: result.ok
          ? okSlice(result.data, false, result.data.meta.stale)
          : errorSlice<FileContent>(result.error),
      });
    }

    async function loadFile(path: string, refresh: boolean): Promise<void> {
      const { selection, ref } = get();
      if (selection === null || ref === null) return;
      set({ file: loadingSlice(get().file) });
      const result = await request('file', (envelope) =>
        client.getFile({ ...envelope, ...selection, ref, path, refresh }),
      );
      if (result === null || get().openPath !== path) return;
      set({
        file: result.ok
          ? okSlice(result.data, false, result.data.meta.stale)
          : errorSlice<FileContent>(result.error),
      });
    }

    async function loadRepoMeta(refresh: boolean): Promise<RepoDetail | null> {
      const { selection } = get();
      if (selection === null) return null;
      set({ repo: loadingSlice(get().repo) });
      const result = await request('repo', (envelope) =>
        client.getRepo({ ...envelope, ...selection, refresh }),
      );
      if (result === null) return null;
      if (!result.ok) {
        set({ repo: errorSlice<RepoDetail>(result.error) });
        return null;
      }
      set({ repo: okSlice(result.data.repo, false, result.data.meta.stale) });
      return result.data.repo;
    }

    /** Loads the root listing and the root README for the current ref. */
    async function loadRoot(refresh: boolean): Promise<void> {
      await Promise.all([loadDir('', refresh), loadReadme('', refresh)]);
    }

    async function loadRuns(page: number, refresh: boolean): Promise<void> {
      const { selection, workflowFilter, branchOnly, ref } = get();
      if (selection === null) return;
      const previous = get().runs;
      const append = page > 1;
      set({
        runs: append
          ? { ...previous, loadingMore: true }
          : { ...previous, status: 'loading', error: null, loadingMore: false },
      });
      const result = await request('runs', (envelope) =>
        client.listRuns({
          ...envelope,
          ...selection,
          ...(workflowFilter === null ? {} : { workflowId: workflowFilter }),
          ...(branchOnly && ref !== null ? { branch: ref } : {}),
          page,
          refresh,
        }),
      );
      if (result === null) return;
      set({
        runs: result.ok
          ? pagedList(previous, result.data, append)
          : errorList(result.error, { ...previous, page }),
      });
    }

    async function loadWorkflows(refresh: boolean): Promise<void> {
      const { selection } = get();
      if (selection === null) return;
      set({ workflows: loadingSlice(get().workflows) });
      const result = await request('workflows', (envelope) =>
        client.listWorkflows({ ...envelope, ...selection, refresh }),
      );
      if (result === null) return;
      set({
        workflows: result.ok
          ? okSlice(result.data.items, result.data.items.length === 0, result.data.meta.stale)
          : errorSlice<readonly Workflow[]>(result.error),
      });
    }

    async function loadList(key: 'search' | 'mine', page: number): Promise<void> {
      const field = key === 'search' ? 'search' : 'myRepos';
      const previous = get()[field];
      const append = page > 1;
      set({
        [field]: append
          ? { ...previous, loadingMore: true }
          : { ...previous, status: 'loading', error: null, loadingMore: false },
      } as Pick<NecrogitState, 'search' | 'myRepos'>);
      const query = get().query.trim();
      const result = await request(key, (envelope) =>
        key === 'search'
          ? client.searchRepos({ ...envelope, query, page })
          : client.listMyRepos({ ...envelope, page }),
      );
      if (result === null) return;
      set({
        [field]: result.ok
          ? pagedList(previous, result.data, append)
          : errorList(result.error, { ...previous, page }),
      } as Pick<NecrogitState, 'search' | 'myRepos'>);
    }

    async function revealDir(path: string): Promise<void> {
      const targets = [...ancestorPaths(path), ...(path === '' ? [] : [path])];
      const expanded = new Set(get().expanded);
      for (const target of targets) {
        expanded.add(target);
      }
      set({ expanded: [...expanded] });
      const pending = ['', ...targets].filter((target) => {
        const slice = get().dirs[target];
        return slice === undefined || slice.status === 'idle' || slice.status === 'error';
      });
      await Promise.all(pending.map((target) => loadDir(target, false)));
    }

    return {
      bridge: 'unknown',
      auth: null,
      rateLimit: EMPTY_RATE_LIMIT_STATE,
      online: true,
      authBusy: false,
      authError: null,
      panel: 'explorer',
      listMode: 'search',
      query: '',
      search: idleList<RepoSummary>(),
      myRepos: idleList<RepoSummary>(),
      selection: null,
      ...INITIAL_REPO_STATE,
      scroll: {},
      linkNotice: null,

      init: async () => {
        if (unsubscribe === null) {
          unsubscribe = client.onStateChanged(applyState);
        }
        const result = await client.getState();
        if (result.ok) {
          applyState(result.data);
          set({ bridge: 'ready' });
        } else {
          set({ bridge: result.error.code === 'UNAVAILABLE' ? 'unavailable' : 'ready' });
        }
      },

      dispose: () => {
        unsubscribe?.();
        unsubscribe = null;
        for (const id of inflight.values()) {
          void client.cancel(id);
        }
        inflight.clear();
      },

      setPanel: (panel) => {
        set({ panel });
      },
      setListMode: (listMode) => {
        set({ listMode });
      },
      setQuery: (query) => {
        set({ query });
      },
      runSearch: async () => {
        if (get().query.trim() === '') return;
        set({ listMode: 'search' });
        await loadList('search', 1);
      },
      loadMoreSearch: async () => {
        const { search } = get();
        if (!search.hasNext || search.loadingMore) return;
        await loadList('search', search.page + 1);
      },
      loadMyRepos: async () => {
        await loadList('mine', 1);
      },
      loadMoreMyRepos: async () => {
        const { myRepos } = get();
        if (!myRepos.hasNext || myRepos.loadingMore) return;
        await loadList('mine', myRepos.page + 1);
      },

      selectRepoFromText: async (text) => {
        const parsed = parseRepoInput(text);
        if (parsed === null) return false;
        await get().selectRepo(parsed.owner, parsed.repo);
        return true;
      },

      selectRepo: async (owner, repo) => {
        abortRepoRequests();
        set({ selection: { owner, repo }, ...INITIAL_REPO_STATE });
        const detail = await loadRepoMeta(false);
        if (detail === null) return;
        set({ ref: detail.defaultBranch });
        if (detail.isEmpty) {
          set({
            dirs: {
              '': okSlice<DirListing>(emptyListing(owner, repo, detail.defaultBranch), true, false),
            },
          });
          return;
        }
        await loadRoot(false);
      },

      clearRepo: () => {
        abortRepoRequests();
        set({ selection: null, ...INITIAL_REPO_STATE, panel: 'explorer' });
      },

      loadBranches: async () => {
        const { selection, branches } = get();
        if (selection === null || branches.status === 'loading') return;
        if (branches.status === 'ok' && !branches.hasNext) return;
        const page = branches.status === 'ok' ? branches.page + 1 : 1;
        const append = page > 1;
        set({
          branches: append
            ? { ...branches, loadingMore: true }
            : { ...branches, status: 'loading', error: null },
        });
        const result = await request('branches', (envelope) =>
          client.listBranches({ ...envelope, ...selection, page }),
        );
        if (result === null) return;
        set({
          branches: result.ok
            ? pagedList(branches, result.data, append)
            : errorList(result.error, { ...branches, page }),
        });
      },

      selectRef: async (ref) => {
        if (get().ref === ref || get().selection === null) return;
        abortRepoRequests();
        set({
          ref,
          dirs: {},
          expanded: [],
          focusPath: '',
          openPath: null,
          file: idleSlice<FileContent>(),
          readme: idleSlice<FileContent>(),
          readmeDir: '',
          viewer: 'readme',
          runs: idleList<WorkflowRun>(),
        });
        await loadRoot(false);
        if (get().branchOnly) await loadRuns(1, false);
      },

      toggleDir: async (path) => {
        const expanded = get().expanded;
        if (expanded.includes(path)) {
          set({
            expanded: expanded.filter((entry) => entry !== path && !entry.startsWith(`${path}/`)),
            focusPath: path,
          });
          return;
        }
        set({ expanded: [...expanded, path], focusPath: path });
        const slice = get().dirs[path];
        if (slice === undefined || slice.status === 'idle' || slice.status === 'error') {
          await loadDir(path, false);
        }
      },

      retryDir: async (path) => {
        await loadDir(path, false);
      },

      focusDir: async (path) => {
        set({ focusPath: path, openPath: null, viewer: 'readme' });
        await Promise.all([revealDir(path), loadReadme(path, false)]);
      },

      openFile: async (path) => {
        const checked = normalizeRepoPath(path);
        if (!checked.ok || checked.path === '') return;
        set({
          openPath: path,
          focusPath: path,
          viewer: 'file',
          panel: 'viewer',
          file: loadingSlice(idleSlice<FileContent>()),
        });
        await Promise.all([revealDir(parentPath(path)), loadFile(path, false)]);
      },

      showReadme: () => {
        set({ viewer: 'readme' });
        const { readme, selection } = get();
        if (selection !== null && readme.status === 'idle') {
          void loadReadme(get().readmeDir, false);
        }
      },

      refresh: async () => {
        const state = get();
        if (state.selection === null) {
          if (state.listMode === 'mine') await loadList('mine', 1);
          else if (state.query.trim() !== '') await loadList('search', 1);
          return;
        }
        const detail = await loadRepoMeta(true);
        if (detail === null || state.ref === null) return;
        const reload: Promise<void>[] = [loadDir('', true)];
        for (const path of get().expanded.slice(0, MAX_REFRESH_DIRS)) {
          reload.push(loadDir(path, true));
        }
        if (get().viewer === 'file' && get().openPath !== null) {
          reload.push(loadFile(get().openPath ?? '', true));
        } else {
          reload.push(loadReadme(get().readmeDir, true));
        }
        if (get().runs.status !== 'idle') {
          reload.push(loadRuns(1, true));
        }
        await Promise.all(reload);
      },

      loadActions: async () => {
        const { selection, workflows, runs } = get();
        if (selection === null) return;
        const tasks: Promise<void>[] = [];
        if (workflows.status === 'idle') tasks.push(loadWorkflows(false));
        if (runs.status === 'idle') tasks.push(loadRuns(1, false));
        await Promise.all(tasks);
      },

      refreshActions: async () => {
        await Promise.all([loadWorkflows(true), loadRuns(1, true)]);
      },

      loadMoreRuns: async () => {
        const { runs } = get();
        if (!runs.hasNext || runs.loadingMore) return;
        await loadRuns(runs.page + 1, false);
      },

      setWorkflowFilter: async (id) => {
        set({ workflowFilter: id, runs: idleList<WorkflowRun>() });
        await loadRuns(1, false);
      },

      setBranchOnly: async (value) => {
        set({ branchOnly: value, runs: idleList<WorkflowRun>() });
        await loadRuns(1, false);
      },

      openLink: async (target) => {
        set({ linkNotice: null });
        const result = await client.openLink(target);
        if (!result.ok) {
          set({ linkNotice: 'failed' });
        } else if (!result.data.opened) {
          // The user declined the confirmation, or main refused the target.
          set({ linkNotice: 'refused' });
        }
      },

      signIn: async () => {
        if (get().authBusy) return;
        set({ authBusy: true, authError: null });
        const result = await client.authStart();
        if (result.ok) {
          set({ authBusy: false, auth: { status: 'pending', prompt: result.data } });
        } else {
          set({ authBusy: false, authError: fail(result.error) });
        }
      },

      cancelSignIn: async () => {
        await client.authCancel();
        // The authoritative state arrives as an event. Reflect the cancel if it does not.
        if (get().auth?.status === 'pending') {
          set({ auth: { status: 'signedOut', lastFailure: 'cancelled' } });
        }
      },

      signOut: async () => {
        const result = await client.signOut();
        if (result.ok) {
          set({
            auth: { status: 'signedOut' },
            myRepos: idleList<RepoSummary>(),
            listMode: 'search',
          });
        } else {
          set({ authError: fail(result.error) });
        }
      },

      saveScroll: (key, top) => {
        const next = { ...get().scroll, [key]: Math.max(0, Math.round(top)) };
        const keys = Object.keys(next);
        // Bounded: the oldest saved positions are dropped first.
        for (const old of keys.slice(0, Math.max(0, keys.length - MAX_SCROLL_ENTRIES))) {
          delete next[old];
        }
        set({ scroll: next });
      },

      dismissLinkNotice: () => {
        set({ linkNotice: null });
      },
    };
  });
}

function emptyListing(owner: string, repo: string, ref: string): DirListing {
  return {
    owner,
    repo,
    ref,
    path: '',
    entries: [],
    truncated: false,
    empty: true,
    meta: { stale: false, fetchedAt: 0 },
  };
}
