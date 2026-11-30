import { vi } from 'vitest';
import type {
  DirEntry,
  DirListing,
  FileContent,
  GithubState,
  RepoDetail,
  RepoSummary,
  WorkflowRun,
} from '@shared/github';
import { EMPTY_RATE_LIMIT_STATE } from '@shared/github';
import type { ClientResult, GithubClient, Paged, UiErrorCode } from './necrogit-store';

export const META = { stale: false, fetchedAt: 1 } as const;

export const SIGNED_OUT_STATE: GithubState = {
  auth: { status: 'signedOut' },
  rateLimit: EMPTY_RATE_LIMIT_STATE,
  online: true,
};

export const ok = <T>(data: T): ClientResult<T> => ({ ok: true, data });
export function fail(code: UiErrorCode, retryAt?: number): ClientResult<never> {
  return { ok: false, error: retryAt === undefined ? { code } : { code, retryAt } };
}

export function repoDetail(overrides: Partial<RepoDetail> = {}): RepoDetail {
  return {
    owner: 'octo',
    name: 'hello',
    description: 'A test repository',
    isPrivate: false,
    isFork: false,
    isArchived: false,
    stars: 1500,
    language: 'TypeScript',
    updatedAt: '2026-01-02T03:04:05Z',
    defaultBranch: 'main',
    forks: 3,
    openIssues: 2,
    license: 'MIT',
    pushedAt: '2026-01-02T03:04:05Z',
    isEmpty: false,
    ...overrides,
  };
}

export function repoSummary(name: string, owner = 'octo'): RepoSummary {
  return {
    owner,
    name,
    description: null,
    isPrivate: false,
    isFork: false,
    isArchived: false,
    stars: 1,
    language: null,
    updatedAt: '2026-01-02T03:04:05Z',
    defaultBranch: 'main',
  };
}

export function entry(path: string, type: DirEntry['type'] = 'file', size = 10): DirEntry {
  return { name: path.split('/').pop() ?? path, path, type, size, sha: 'abc' };
}

export function listing(path: string, entries: readonly DirEntry[], ref = 'main'): DirListing {
  return {
    owner: 'octo',
    repo: 'hello',
    ref,
    path,
    entries: [...entries],
    truncated: false,
    empty: entries.length === 0,
    meta: META,
  };
}

export function textFile(path: string, text: string): FileContent {
  return {
    kind: 'text',
    owner: 'octo',
    repo: 'hello',
    ref: 'main',
    path,
    name: path.split('/').pop() ?? path,
    size: text.length,
    sha: 'sha1',
    meta: META,
    text,
  };
}

export function run(id: number, category: WorkflowRun['category'], branch = 'main'): WorkflowRun {
  return {
    id,
    workflowId: 7,
    name: 'CI',
    title: `Commit ${String(id)}`,
    branch,
    event: 'push',
    status:
      category === 'inProgress' ? 'in_progress' : category === 'queued' ? 'queued' : 'completed',
    conclusion: category === 'success' ? 'success' : category === 'failure' ? 'failure' : null,
    category,
    runNumber: id,
    createdAt: '2026-01-02T03:04:05Z',
    updatedAt: '2026-01-02T03:04:06Z',
  };
}

export function paged<T>(items: readonly T[], page = 1, hasNext = false): Paged<T> {
  return { items, page, hasNext, meta: META };
}

/** A fake client. Every method is a spy with a harmless default; tests override what they need. */
export function fakeClient(overrides: Partial<GithubClient> = {}): GithubClient & {
  readonly emit: (state: GithubState) => void;
} {
  let listener: ((state: GithubState) => void) | null = null;
  const client: GithubClient = {
    getState: vi.fn(() => Promise.resolve(ok(SIGNED_OUT_STATE))),
    onStateChanged: vi.fn((next: (state: GithubState) => void) => {
      listener = next;
      return () => {
        listener = null;
      };
    }),
    searchRepos: vi.fn(() => Promise.resolve(ok(paged([repoSummary('hello')])))),
    listMyRepos: vi.fn(() => Promise.resolve(ok(paged([repoSummary('mine')])))),
    getRepo: vi.fn(() => Promise.resolve(ok({ repo: repoDetail(), meta: META }))),
    listBranches: vi.fn(() =>
      Promise.resolve(
        ok(
          paged([
            { name: 'main', isProtected: false },
            { name: 'dev', isProtected: false },
          ]),
        ),
      ),
    ),
    listDir: vi.fn((req) =>
      Promise.resolve(
        ok(
          listing(
            req.path,
            req.path === ''
              ? [entry('src', 'dir', 0), entry('README.md'), entry('a.ts')]
              : [entry(`${req.path}/b.ts`)],
            req.ref,
          ),
        ),
      ),
    ),
    getFile: vi.fn((req) => Promise.resolve(ok(textFile(req.path, 'const a = 1;\n')))),
    getReadme: vi.fn((req) =>
      Promise.resolve(
        ok(textFile(req.dir === '' ? 'README.md' : `${req.dir}/README.md`, '# Hello\n\nWorld')),
      ),
    ),
    listWorkflows: vi.fn(() =>
      Promise.resolve(
        ok({
          items: [{ id: 7, name: 'CI', path: '.github/workflows/ci.yml', state: 'active' }],
          meta: META,
        }),
      ),
    ),
    listRuns: vi.fn(() => Promise.resolve(ok(paged([run(1, 'success'), run(2, 'failure')])))),
    openLink: vi.fn(() => Promise.resolve(ok({ opened: true }))),
    cancel: vi.fn(() => Promise.resolve()),
    authStart: vi.fn(() =>
      Promise.resolve(
        ok({
          userCode: 'ABCD-1234',
          verificationUri: 'https://github.com/login/device' as const,
          expiresAt: Date.now() + 600_000,
          intervalSeconds: 5,
        }),
      ),
    ),
    authCancel: vi.fn(() => Promise.resolve(ok({ ok: true as const }))),
    signOut: vi.fn(() => Promise.resolve(ok({ ok: true as const }))),
    ...overrides,
  };
  return Object.assign(client, {
    emit: (state: GithubState): void => {
      listener?.(state);
    },
  });
}

/** Deterministic request ids that satisfy the uuid schema. */
export function counterIds(): () => string {
  let n = 0;
  return () => {
    n += 1;
    return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  };
}

/** Lets pending promise chains settle. */
export async function flush(): Promise<void> {
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve();
  }
}
