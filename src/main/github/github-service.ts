import {
  DEVICE_VERIFICATION_URI,
  GITHUB_LIMITS,
  createGithubError,
  normalizeRepoPath,
  type Branch,
  type DataMeta,
  type DevicePrompt,
  type DirListing,
  type FileContent,
  type GithubErrorCode,
  type GithubGetFileRequest,
  type GithubGetReadmeRequest,
  type GithubGetRepoRequest,
  type GithubListBranchesRequest,
  type GithubListDirRequest,
  type GithubListRunsRequest,
  type GithubListWorkflowsRequest,
  type GithubOpenExternalRequest,
  type GithubOutcome,
  type GithubSearchReposRequest,
  type GithubState,
  type RepoDetail,
  type RepoSummary,
  type Workflow,
  type WorkflowRun,
} from '@shared/github';
import {
  createOctokitApiClient,
  type ApiOutcome,
  type GithubApiClient,
} from './api/github-api-client';
import { endpoints, hasNextLink, webUrls } from './api/endpoints';
import {
  decodeBase64,
  decodeContent,
  mapBranches,
  mapDirEntries,
  mapRepoDetail,
  mapRepoSummary,
  mapRuns,
  mapWorkflows,
} from './api/mappers';
import {
  upstreamBranchesSchema,
  upstreamContentsSchema,
  upstreamRepoSchema,
  upstreamRunsSchema,
  upstreamSearchSchema,
  upstreamUserSchema,
  upstreamWorkflowsSchema,
  type UpstreamContentItem,
  type UpstreamRepo,
} from './api/upstream';
import { AuthService } from './auth/auth-service';
import type { Sleep } from './auth/device-flow';
import { createSessionOnlyTokenStore, type GithubTokenStore } from './auth/token-store';
import { ResponseCache } from './cache/response-cache';
import { allowsStale, toGithubError } from './errors';
import { RateLimitTracker, type RateResource } from './rate-limit/rate-limit-state';
import { RequestRegistry } from './request-registry';
import { createGuardedTransport, type HttpFetch } from './transport/guarded-transport';

export interface GithubServiceDeps {
  /** Network function handed to the guarded transport (ADR 0013 option C or A). */
  readonly fetch: HttpFetch;
  /** Public GitHub App client ID, or `null`. Browsing works without it. */
  readonly clientId: string | null;
  /** Secure store from desktop-engineer. Defaults to session-only (nothing persisted). */
  readonly tokenStore?: GithubTokenStore;
  readonly now?: () => number;
  readonly sleep?: Sleep;
  /** Test seam: replaces the Octokit client. */
  readonly apiClient?: GithubApiClient;
}

export type Paged<T> = {
  readonly items: T[];
  readonly page: number;
  readonly hasNext: boolean;
  readonly meta: DataMeta;
};

export interface ExternalTarget {
  readonly url: string;
  /** `true` for `github.com` and its subdomains. Other hosts need a main-side confirm (ADR 0013 item 10). */
  readonly isGithubHost: boolean;
}

interface CallContext {
  readonly requestId: string;
  readonly scope?: string | undefined;
  readonly refresh?: boolean | undefined;
}

/** Raised by response parsers for an expected, typed failure (for example a directory as file). */
class DomainFailure extends Error {
  public readonly code: GithubErrorCode;
  public constructor(code: GithubErrorCode) {
    super(code);
    this.name = 'DomainFailure';
    this.code = code;
  }
}

interface GetSpec<T> {
  readonly url: string;
  readonly resource: RateResource;
  readonly ttlMs: number;
  readonly maxBytes?: number;
  readonly requiresAuth?: boolean;
  readonly parse: (data: unknown, link: string | null) => T;
  /** Turns selected HTTP errors into data (for example an empty repository). Not cached. */
  readonly recover?: (outcome: Extract<ApiOutcome, { kind: 'http' }>) => T | undefined;
}

type Fetched<T> = GithubOutcome<{ readonly value: T; readonly meta: DataMeta }>;

function estimateSize(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value) ?? '', 'utf8');
}

function pageInfo(page: number, link: string | null, total: number | null, perPage: number) {
  const more = hasNextLink(link) || (total !== null && page * perPage < total);
  return page < GITHUB_LIMITS.maxPages && more;
}

function safeSummaries(repos: readonly UpstreamRepo[]): RepoSummary[] {
  const items: RepoSummary[] = [];
  for (const repo of repos) {
    // Public-only product scope (ADR 0019): private repositories are never listed.
    if (repo.private) continue;
    try {
      items.push(mapRepoSummary(repo));
    } catch {
      // A repository the contract cannot represent is skipped, not fatal for the page.
    }
  }
  return items;
}

/**
 * NecroGit service facade (design section 2). Every operation is read-only, validates its input
 * again, consults the bounded cache and the rate-limit gate, then calls GitHub through the guarded
 * transport. It returns typed outcomes and never throws to its caller.
 */
export function createGithubService(deps: GithubServiceDeps) {
  const now = deps.now ?? Date.now;
  const cache = new ResponseCache();
  const rate = new RateLimitTracker();
  const registry = new RequestRegistry();
  const listeners = new Set<(state: GithubState) => void>();
  let online = true;

  const emit = (): void => {
    const state = getState();
    for (const listener of listeners) {
      try {
        listener(state);
      } catch {
        // A failing listener must not break the service.
      }
    }
  };

  const transport = createGuardedTransport({
    fetch: deps.fetch,
    onResponse: ({ status, headers }) => {
      const changed = rate.observe(status, headers, now());
      if (!online || changed) {
        online = true;
        emit();
      }
    },
    onNetworkFailure: (code) => {
      if (code === 'OFFLINE' && online) {
        online = false;
        emit();
      }
    },
  });
  const api = deps.apiClient ?? createOctokitApiClient({ transport, now });

  const auth = new AuthService({
    transport,
    clientId: deps.clientId,
    store: deps.tokenStore ?? createSessionOnlyTokenStore(),
    now,
    ...(deps.sleep === undefined ? {} : { sleep: deps.sleep }),
    fetchLogin: async (token, signal) => {
      const outcome = await api.get(endpoints.user(), { token, signal });
      if (outcome.kind !== 'ok') return null;
      const user = upstreamUserSchema.safeParse(outcome.data);
      return user.success ? user.data.login : null;
    },
    onChange: emit,
    onIdentityCleared: (partition) => {
      registry.cancelAll();
      cache.purgePartition(partition);
      rate.reset();
    },
  });

  function getState(): GithubState {
    rate.expire(now());
    return { auth: auth.getState(), rateLimit: rate.snapshot(), online };
  }

  function fail<T>(code: GithubErrorCode, retryAt?: number): GithubOutcome<T> {
    return { ok: false, error: createGithubError(code, retryAt) };
  }

  async function cachedGet<T>(ctx: CallContext, spec: GetSpec<T>): Promise<Fetched<T>> {
    // Resolve the token first: an expired token clears its identity before the cache key and the
    // request slot are chosen, so the request cannot cancel itself or land in a purged partition.
    const token = auth.tokenForRequest();
    if (spec.requiresAuth === true && token === undefined) return fail('NOT_AUTHENTICATED');
    const key = ResponseCache.key(auth.partition(), spec.url);
    const entry = cache.get<T>(key);
    const stale = (): Fetched<T> | undefined =>
      entry === undefined
        ? undefined
        : {
            ok: true,
            data: { value: entry.value, meta: { stale: true, fetchedAt: entry.fetchedAt } },
          };

    if (entry !== undefined && ctx.refresh !== true && cache.isFresh(entry, now())) {
      return {
        ok: true,
        data: { value: entry.value, meta: { stale: false, fetchedAt: entry.fetchedAt } },
      };
    }
    const gate = rate.gate(spec.resource, now());
    if (!gate.open) return stale() ?? fail('RATE_LIMITED', gate.retryAt);

    const acquired = await registry.acquire(ctx.requestId, ctx.scope);
    if (!acquired.ok) return fail(acquired.code);
    let outcome: ApiOutcome;
    try {
      outcome = await api.get(spec.url, {
        signal: acquired.lease.signal,
        token,
        etag: entry?.etag ?? null,
        ...(spec.maxBytes === undefined ? {} : { maxBytes: spec.maxBytes }),
      });
    } finally {
      acquired.lease.release();
    }

    const fetchedAt = now();
    if (outcome.kind === 'notModified') {
      if (entry === undefined) return fail('UPSTREAM_INVALID');
      cache.touch(key, fetchedAt);
      return { ok: true, data: { value: entry.value, meta: { stale: false, fetchedAt } } };
    }
    if (outcome.kind === 'ok') {
      let value: T;
      try {
        value = spec.parse(outcome.data, outcome.link);
      } catch (error) {
        return fail(error instanceof DomainFailure ? error.code : 'UPSTREAM_INVALID');
      }
      cache.set(key, {
        value,
        etag: outcome.etag,
        fetchedAt,
        ttlMs: spec.ttlMs,
        size: estimateSize(value),
      });
      return { ok: true, data: { value, meta: { stale: false, fetchedAt } } };
    }
    if (outcome.kind === 'http') {
      if (outcome.status === 401 && token !== undefined) {
        await auth.markExpired();
        return fail('AUTH_EXPIRED');
      }
      const recovered = spec.recover?.(outcome);
      if (recovered !== undefined)
        return { ok: true, data: { value: recovered, meta: { stale: false, fetchedAt } } };
    }
    const error = toGithubError(outcome, token !== undefined);
    if (allowsStale(error)) return stale() ?? { ok: false, error };
    return { ok: false, error };
  }

  function paged<T>(
    result: Fetched<{ items: T[]; hasNext: boolean }>,
    page: number,
  ): GithubOutcome<Paged<T>> {
    if (!result.ok) return result;
    return {
      ok: true,
      data: {
        items: result.data.value.items,
        hasNext: result.data.value.hasNext,
        page,
        meta: result.data.meta,
      },
    };
  }

  /**
   * Public-only gate (ADR 0019). Resolves repository metadata once (cached, shared with
   * `getRepo`) and reports a private repository as NOT_FOUND, signed in or not, so no contents,
   * README, branch, workflow or run request is ever sent for it.
   */
  async function resolveRepo(
    ctx: CallContext,
    owner: string,
    repo: string,
  ): Promise<Fetched<RepoDetail>> {
    const result = await cachedGet<RepoDetail>(ctx, {
      url: endpoints.repo(owner, repo),
      resource: 'core',
      ttlMs: GITHUB_LIMITS.listTtlMs,
      parse: (data) => mapRepoDetail(upstreamRepoSchema.parse(data)),
    });
    if (result.ok && result.data.value.isPrivate) return fail('NOT_FOUND');
    return result;
  }

  async function publicGate(
    ctx: CallContext,
    owner: string,
    repo: string,
  ): Promise<GithubOutcome<never> | null> {
    const result = await resolveRepo({ requestId: ctx.requestId, scope: ctx.scope }, owner, repo);
    return result.ok ? null : result;
  }

  function segmentsOf(path: string): readonly string[] {
    const parsed = normalizeRepoPath(path);
    if (!parsed.ok) throw new DomainFailure('UNSUPPORTED');
    return parsed.segments;
  }

  function toFileContent(
    item: UpstreamContentItem,
    loc: { owner: string; repo: string; ref: string },
    maxBytes: number,
    meta: DataMeta,
  ): FileContent {
    const path = normalizeRepoPath(item.path);
    if (
      !path.ok ||
      path.segments.length === 0 ||
      item.name.length > GITHUB_LIMITS.maxSegmentLength
    ) {
      throw new DomainFailure('UPSTREAM_INVALID');
    }
    const base = { ...loc, path: item.path, name: item.name, size: item.size, sha: item.sha, meta };
    if (item.type === 'symlink') return { ...base, kind: 'symlink' };
    if (item.type === 'submodule') return { ...base, kind: 'submodule' };
    if (item.type !== 'file') throw new DomainFailure('UNSUPPORTED');
    if (item.size > maxBytes) return { ...base, kind: 'tooLarge', limit: maxBytes };
    // Files above the Contents API inline limit come back without base64 content.
    if (item.encoding !== 'base64' || item.content === undefined) {
      return item.size === 0
        ? { ...base, kind: 'text', text: '' }
        : { ...base, kind: 'tooLarge', limit: maxBytes };
    }
    const bytes = decodeBase64(item.content);
    if (bytes === null) throw new DomainFailure('UPSTREAM_INVALID');
    if (bytes.byteLength > maxBytes) return { ...base, kind: 'tooLarge', limit: maxBytes };
    const decoded = decodeContent(bytes);
    return decoded.kind === 'text'
      ? { ...base, kind: 'text', text: decoded.text }
      : { ...base, kind: 'binary' };
  }

  async function fetchFile(
    ctx: CallContext,
    loc: { owner: string; repo: string; ref: string },
    url: string,
    maxBytes: number,
  ): Promise<GithubOutcome<FileContent>> {
    const result = await cachedGet<UpstreamContentItem>(ctx, {
      url,
      resource: 'core',
      ttlMs: GITHUB_LIMITS.blobTtlMs,
      parse: (data) => {
        const parsed = upstreamContentsSchema.parse(data);
        if (Array.isArray(parsed)) throw new DomainFailure('UNSUPPORTED');
        // Cache only what is needed: drop oversized content before it enters the cache.
        return parsed.size > maxBytes
          ? { ...parsed, content: undefined, encoding: 'none' }
          : parsed;
      },
    });
    if (!result.ok) return result;
    try {
      return { ok: true, data: toFileContent(result.data.value, loc, maxBytes, result.data.meta) };
    } catch (error) {
      return fail(error instanceof DomainFailure ? error.code : 'UPSTREAM_INVALID');
    }
  }

  return {
    getState,

    /** Subscribes to auth, rate-limit and online changes. Returns an unsubscribe function. */
    onStateChanged(listener: (state: GithubState) => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** Loads a stored credential (call once at startup, after the app is ready). */
    restore: () => auth.restore(),

    async searchRepos(req: GithubSearchReposRequest): Promise<GithubOutcome<Paged<RepoSummary>>> {
      const result = await cachedGet(req, {
        url: endpoints.searchRepos(req.query, req.page),
        resource: 'search',
        ttlMs: GITHUB_LIMITS.listTtlMs,
        parse: (data, link) => {
          const body = upstreamSearchSchema.parse(data);
          return {
            items: safeSummaries(body.items),
            hasNext: pageInfo(req.page, link, body.total_count, GITHUB_LIMITS.perPageDefault),
          };
        },
      });
      return paged(result, req.page);
    },

    async getRepo(
      req: GithubGetRepoRequest,
    ): Promise<GithubOutcome<{ repo: RepoDetail; meta: DataMeta }>> {
      const result = await resolveRepo(req, req.owner, req.repo);
      return result.ok
        ? { ok: true, data: { repo: result.data.value, meta: result.data.meta } }
        : result;
    },

    async listBranches(req: GithubListBranchesRequest): Promise<GithubOutcome<Paged<Branch>>> {
      const blocked = await publicGate(req, req.owner, req.repo);
      if (blocked !== null) return blocked;
      const result = await cachedGet(req, {
        url: endpoints.branches(req.owner, req.repo, req.page),
        resource: 'core',
        ttlMs: GITHUB_LIMITS.listTtlMs,
        parse: (data, link) => ({
          items: mapBranches(upstreamBranchesSchema.parse(data)),
          hasNext: pageInfo(req.page, link, null, GITHUB_LIMITS.perPageMax),
        }),
      });
      return paged(result, req.page);
    },

    async listDir(req: GithubListDirRequest): Promise<GithubOutcome<DirListing>> {
      let segments: readonly string[];
      try {
        segments = segmentsOf(req.path);
      } catch {
        return fail('UNSUPPORTED');
      }
      const blocked = await publicGate(req, req.owner, req.repo);
      if (blocked !== null) return blocked;
      type Listing = Pick<DirListing, 'entries' | 'truncated' | 'empty'>;
      const result = await cachedGet<Listing>(req, {
        url: endpoints.contents(req.owner, req.repo, segments, req.ref),
        resource: 'core',
        ttlMs: GITHUB_LIMITS.listTtlMs,
        parse: (data) => {
          const parsed = upstreamContentsSchema.parse(data);
          if (!Array.isArray(parsed)) throw new DomainFailure('UNSUPPORTED');
          const { entries } = mapDirEntries(parsed);
          return {
            entries,
            truncated: parsed.length >= GITHUB_LIMITS.maxDirEntries,
            empty: parsed.length === 0,
          };
        },
        recover: (outcome) => {
          // Empty repositories answer 409, or 404 with an "empty" message, for the root listing.
          const emptyRepo =
            req.path === '' &&
            (outcome.status === 409 ||
              (outcome.status === 404 && /empty/i.test(outcome.upstreamMessage ?? '')));
          return emptyRepo ? { entries: [], truncated: false, empty: true } : undefined;
        },
      });
      if (!result.ok) return result;
      return {
        ok: true,
        data: {
          owner: req.owner,
          repo: req.repo,
          ref: req.ref,
          path: req.path,
          ...result.data.value,
          meta: result.data.meta,
        },
      };
    },

    async getFile(req: GithubGetFileRequest): Promise<GithubOutcome<FileContent>> {
      let segments: readonly string[];
      try {
        segments = segmentsOf(req.path);
      } catch {
        return fail('UNSUPPORTED');
      }
      if (segments.length === 0) return fail('UNSUPPORTED');
      const blocked = await publicGate(req, req.owner, req.repo);
      if (blocked !== null) return blocked;
      return fetchFile(
        req,
        { owner: req.owner, repo: req.repo, ref: req.ref },
        endpoints.contents(req.owner, req.repo, segments, req.ref),
        GITHUB_LIMITS.maxFileBytes,
      );
    },

    async getReadme(req: GithubGetReadmeRequest): Promise<GithubOutcome<FileContent>> {
      let segments: readonly string[];
      try {
        segments = segmentsOf(req.dir);
      } catch {
        return fail('UNSUPPORTED');
      }
      const blocked = await publicGate(req, req.owner, req.repo);
      if (blocked !== null) return blocked;
      return fetchFile(
        req,
        { owner: req.owner, repo: req.repo, ref: req.ref },
        endpoints.readme(req.owner, req.repo, segments, req.ref),
        GITHUB_LIMITS.maxReadmeBytes,
      );
    },

    async listWorkflows(
      req: GithubListWorkflowsRequest,
    ): Promise<GithubOutcome<{ items: Workflow[]; meta: DataMeta }>> {
      const blocked = await publicGate(req, req.owner, req.repo);
      if (blocked !== null) return blocked;
      const result = await cachedGet(req, {
        url: endpoints.workflows(req.owner, req.repo),
        resource: 'core',
        ttlMs: GITHUB_LIMITS.listTtlMs,
        parse: (data) => mapWorkflows(upstreamWorkflowsSchema.parse(data)),
      });
      return result.ok
        ? { ok: true, data: { items: result.data.value, meta: result.data.meta } }
        : result;
    },

    async listRuns(req: GithubListRunsRequest): Promise<GithubOutcome<Paged<WorkflowRun>>> {
      const blocked = await publicGate(req, req.owner, req.repo);
      if (blocked !== null) return blocked;
      const result = await cachedGet(req, {
        url: endpoints.runs(req.owner, req.repo, req.page, req.workflowId, req.branch),
        resource: 'core',
        ttlMs: GITHUB_LIMITS.listTtlMs,
        parse: (data, link) => {
          const body = upstreamRunsSchema.parse(data);
          return {
            items: mapRuns(body),
            hasNext: pageInfo(req.page, link, body.total_count, GITHUB_LIMITS.perPageDefault),
          };
        },
      });
      return paged(result, req.page);
    },

    /** Resolves an open-external request to a validated `https:` URL, or `null`. */
    resolveExternal(req: GithubOpenExternalRequest): ExternalTarget | null {
      let href: string;
      switch (req.kind) {
        case 'repo':
          href = webUrls.repo(req.owner, req.repo);
          break;
        case 'file': {
          const parsed = normalizeRepoPath(req.path);
          if (!parsed.ok) return null;
          href = webUrls.file(req.owner, req.repo, req.ref, parsed.segments);
          break;
        }
        case 'run':
          href = webUrls.run(req.owner, req.repo, req.runId);
          break;
        case 'device-verification':
          href = DEVICE_VERIFICATION_URI;
          break;
        case 'url':
          href = req.url;
          break;
      }
      let url: URL;
      try {
        url = new URL(href);
      } catch {
        return null;
      }
      if (
        url.protocol !== 'https:' ||
        url.username !== '' ||
        url.password !== '' ||
        url.port !== ''
      ) {
        return null;
      }
      if (url.href.length > GITHUB_LIMITS.maxUrlLength) return null;
      const host = url.hostname;
      return { url: url.href, isGithubHost: host === 'github.com' || host.endsWith('.github.com') };
    },

    cancel: (requestId: string): boolean => registry.cancel(requestId),

    authStart: (): Promise<GithubOutcome<DevicePrompt>> => auth.start(),
    authCancel: (): boolean => auth.cancel(),
    signOut: (): Promise<void> => auth.signOut(),

    /** Aborts all requests and any device flow (window close, quit). */
    dispose(): void {
      registry.cancelAll();
      auth.dispose();
      listeners.clear();
      cache.clear();
    },
  };
}
export type GithubService = ReturnType<typeof createGithubService>;
