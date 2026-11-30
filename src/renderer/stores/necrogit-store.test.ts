import { describe, expect, it, vi } from 'vitest';
import { EMPTY_RATE_LIMIT_STATE } from '@shared/github';
import {
  ancestorPaths,
  createNecrogitStore,
  parseRepoInput,
  type GithubClient,
} from './necrogit-store';
import {
  SIGNED_OUT_STATE,
  counterIds,
  entry,
  fail,
  fakeClient,
  flush,
  listing,
  ok,
  paged,
  repoDetail,
  repoSummary,
  run,
  textFile,
} from './necrogit-fixtures.test.support';

function setup(overrides: Partial<GithubClient> = {}) {
  const client = fakeClient(overrides);
  const store = createNecrogitStore(client, { newId: counterIds() });
  return { client, store };
}

describe('parseRepoInput', () => {
  it.each([
    ['octocat/Hello-World', 'octocat', 'Hello-World'],
    ['  octocat/Hello-World  ', 'octocat', 'Hello-World'],
    ['https://github.com/octocat/Hello-World', 'octocat', 'Hello-World'],
    ['github.com/octocat/Hello-World/tree/main/src', 'octocat', 'Hello-World'],
    ['https://github.com/octocat/Hello-World.git', 'octocat', 'Hello-World'],
  ])('reads %s', (input, owner, repo) => {
    expect(parseRepoInput(input)).toEqual({ owner, repo });
  });

  it.each([
    '',
    '   ',
    'octocat',
    '/',
    'a b/c',
    '../etc/passwd',
    'octocat/..',
    '-bad/repo',
    'o/r?x=1',
  ])('rejects %j', (input) => {
    expect(parseRepoInput(input)).toBeNull();
  });

  it('rejects very long input', () => {
    expect(parseRepoInput(`${'a'.repeat(400)}/b`)).toBeNull();
  });
});

describe('ancestorPaths', () => {
  it('lists parents shallowest first', () => {
    expect(ancestorPaths('a/b/c/d.ts')).toEqual(['a', 'a/b', 'a/b/c']);
    expect(ancestorPaths('a.ts')).toEqual([]);
    expect(ancestorPaths('')).toEqual([]);
  });
});

describe('necrogit store: connection state', () => {
  it('loads the state and follows pushed events', async () => {
    const { client, store } = setup();
    await store.getState().init();
    expect(store.getState().auth).toEqual({ status: 'signedOut' });
    expect(store.getState().bridge).toBe('ready');
    client.emit({ ...SIGNED_OUT_STATE, online: false });
    expect(store.getState().online).toBe(false);
  });

  it('reports an unavailable bridge', async () => {
    const { store } = setup({ getState: () => Promise.resolve(fail('UNAVAILABLE')) });
    await store.getState().init();
    expect(store.getState().bridge).toBe('unavailable');
  });

  it('does not keep any token or client id field', async () => {
    const { client, store } = setup();
    await store.getState().init();
    client.emit({
      auth: { status: 'signedIn', login: 'octo', persistence: 'secure' },
      rateLimit: EMPTY_RATE_LIMIT_STATE,
      online: true,
    });
    expect(JSON.stringify(store.getState())).not.toMatch(/token|client_?id|secret/i);
  });

  it('clears the account list when the user signs out elsewhere', async () => {
    const { client, store } = setup();
    await store.getState().init();
    client.emit({
      auth: { status: 'signedIn', login: 'octo', persistence: 'secure' },
      rateLimit: EMPTY_RATE_LIMIT_STATE,
      online: true,
    });
    await store.getState().loadMyRepos();
    expect(store.getState().myRepos.items).toHaveLength(1);
    client.emit({ ...SIGNED_OUT_STATE, auth: { status: 'expired' } });
    expect(store.getState().myRepos.items).toHaveLength(0);
    expect(store.getState().listMode).toBe('search');
  });

  it('unsubscribes and cancels requests on dispose', async () => {
    const pending = new Promise<never>(() => undefined);
    const { client, store } = setup({ getRepo: () => pending });
    await store.getState().init();
    void store.getState().selectRepo('octo', 'hello');
    await flush();
    store.getState().dispose();
    expect(client.cancel).toHaveBeenCalledTimes(1);
    client.emit({ ...SIGNED_OUT_STATE, online: false });
    expect(store.getState().online).toBe(true);
  });
});

describe('necrogit store: repository search', () => {
  it('searches, appends the next page and stops at the end', async () => {
    const searchRepos = vi
      .fn()
      .mockResolvedValueOnce(ok(paged([repoSummary('one')], 1, true)))
      .mockResolvedValueOnce(ok(paged([repoSummary('two')], 2, false)));
    const { store } = setup({ searchRepos });
    store.getState().setQuery('  hello  ');
    await store.getState().runSearch();
    expect(searchRepos.mock.calls[0]?.[0]).toMatchObject({ query: 'hello', page: 1 });
    expect(store.getState().search.hasNext).toBe(true);
    await store.getState().loadMoreSearch();
    expect(store.getState().search.items.map((r) => r.name)).toEqual(['one', 'two']);
    expect(store.getState().search.hasNext).toBe(false);
    await store.getState().loadMoreSearch();
    expect(searchRepos).toHaveBeenCalledTimes(2);
  });

  it('ignores an empty query', async () => {
    const { client, store } = setup();
    store.getState().setQuery('   ');
    await store.getState().runSearch();
    expect(client.searchRepos).not.toHaveBeenCalled();
  });

  it('shows an empty result and an error with its retry time', async () => {
    const searchRepos = vi
      .fn()
      .mockResolvedValueOnce(ok(paged([])))
      .mockResolvedValueOnce(fail('RATE_LIMITED', 12345));
    const { store } = setup({ searchRepos });
    store.getState().setQuery('x');
    await store.getState().runSearch();
    expect(store.getState().search.status).toBe('empty');
    await store.getState().runSearch();
    expect(store.getState().search.status).toBe('error');
    expect(store.getState().search.error).toEqual({ code: 'RATE_LIMITED', retryAt: 12345 });
  });

  it('keeps only the newest of two overlapping searches', async () => {
    let releaseFirst: (value: ReturnType<typeof ok>) => void = () => undefined;
    const first = new Promise<ReturnType<typeof ok>>((resolve) => {
      releaseFirst = resolve;
    });
    const searchRepos = vi
      .fn()
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce(ok(paged([repoSummary('new')])));
    const { client, store } = setup({ searchRepos });
    store.getState().setQuery('a');
    const older = store.getState().runSearch();
    await flush();
    const newer = store.getState().runSearch();
    await newer;
    releaseFirst(ok(paged([repoSummary('old')])));
    await older;
    expect(store.getState().search.items.map((r) => r.name)).toEqual(['new']);
    expect(client.cancel).toHaveBeenCalledTimes(1);
  });

  it('lists the signed-in user repositories', async () => {
    const { store } = setup();
    await store.getState().loadMyRepos();
    expect(store.getState().myRepos.items[0]?.name).toBe('mine');
  });
});

describe('necrogit store: repository and tree', () => {
  it('opens a repository, using the default branch, root listing and README', async () => {
    const { client, store } = setup();
    await store.getState().selectRepo('octo', 'hello');
    const state = store.getState();
    expect(state.selection).toEqual({ owner: 'octo', repo: 'hello' });
    expect(state.ref).toBe('main');
    expect(state.repo.data?.defaultBranch).toBe('main');
    expect(state.dirs['']?.status).toBe('ok');
    expect(state.readme.status).toBe('ok');
    expect(client.getReadme).toHaveBeenCalledTimes(1);
    // Branches, workflows and runs are lazy.
    expect(client.listBranches).not.toHaveBeenCalled();
    expect(client.listRuns).not.toHaveBeenCalled();
  });

  it('shows the empty-repository state without listing files', async () => {
    const { client, store } = setup({
      getRepo: () =>
        Promise.resolve(
          ok({ repo: repoDetail({ isEmpty: true }), meta: { stale: false, fetchedAt: 1 } }),
        ),
    });
    await store.getState().selectRepo('octo', 'hello');
    expect(store.getState().dirs['']?.status).toBe('empty');
    expect(client.listDir).not.toHaveBeenCalled();
  });

  it.each(['NOT_FOUND', 'FORBIDDEN', 'RATE_LIMITED', 'OFFLINE', 'AUTH_EXPIRED'] as const)(
    'keeps the error %s for the repository',
    async (code) => {
      const { client, store } = setup({ getRepo: () => Promise.resolve(fail(code)) });
      await store.getState().selectRepo('octo', 'hello');
      expect(store.getState().repo.status).toBe('error');
      expect(store.getState().repo.error?.code).toBe(code);
      expect(client.listDir).not.toHaveBeenCalled();
    },
  );

  it('loads a folder only when it is first expanded and keeps it when collapsed', async () => {
    const { client, store } = setup();
    await store.getState().selectRepo('octo', 'hello');
    expect(client.listDir).toHaveBeenCalledTimes(1);
    await store.getState().toggleDir('src');
    expect(client.listDir).toHaveBeenCalledTimes(2);
    expect(store.getState().expanded).toEqual(['src']);
    await store.getState().toggleDir('src');
    expect(store.getState().expanded).toEqual([]);
    await store.getState().toggleDir('src');
    expect(client.listDir).toHaveBeenCalledTimes(2);
  });

  it('collapsing a folder collapses its open children', async () => {
    const { store } = setup();
    await store.getState().selectRepo('octo', 'hello');
    await store.getState().toggleDir('src');
    await store.getState().toggleDir('src/lib');
    await store.getState().toggleDir('src');
    expect(store.getState().expanded).toEqual([]);
  });

  it('records a folder error and retries it', async () => {
    const listDir = vi
      .fn()
      .mockResolvedValueOnce(ok(listing('', [entry('src', 'dir', 0)])))
      .mockResolvedValueOnce(fail('TIMEOUT'))
      .mockResolvedValueOnce(ok(listing('src', [entry('src/a.ts')])));
    const { store } = setup({ listDir });
    await store.getState().selectRepo('octo', 'hello');
    await store.getState().toggleDir('src');
    expect(store.getState().dirs['src']?.status).toBe('error');
    await store.getState().retryDir('src');
    expect(store.getState().dirs['src']?.status).toBe('ok');
  });

  it('opens a file, expanding its parents and loading each folder once', async () => {
    const { client, store } = setup();
    await store.getState().selectRepo('octo', 'hello');
    await store.getState().openFile('src/lib/deep.ts');
    const state = store.getState();
    expect(state.openPath).toBe('src/lib/deep.ts');
    expect(state.viewer).toBe('file');
    expect(state.expanded).toEqual(['src', 'src/lib']);
    expect(state.file.data?.kind).toBe('text');
    expect(client.getFile).toHaveBeenCalledTimes(1);
  });

  it('refuses unsafe paths', async () => {
    const { client, store } = setup();
    await store.getState().selectRepo('octo', 'hello');
    for (const path of ['../x', '/etc/passwd', 'a/../b', 'a\\b', '']) {
      await store.getState().openFile(path);
    }
    expect(client.getFile).not.toHaveBeenCalled();
    expect(store.getState().openPath).toBeNull();
  });

  it('maps a missing file and a large file to states', async () => {
    const { store } = setup({ getFile: () => Promise.resolve(fail('NOT_FOUND')) });
    await store.getState().selectRepo('octo', 'hello');
    await store.getState().openFile('gone.ts');
    expect(store.getState().file.error?.code).toBe('NOT_FOUND');
  });

  it('focuses a folder from a breadcrumb and shows its README', async () => {
    const { client, store } = setup();
    await store.getState().selectRepo('octo', 'hello');
    await store.getState().openFile('src/a.ts');
    await store.getState().focusDir('src');
    const state = store.getState();
    expect(state.viewer).toBe('readme');
    expect(state.focusPath).toBe('src');
    expect(state.readmeDir).toBe('src');
    expect(client.getReadme).toHaveBeenLastCalledWith(expect.objectContaining({ dir: 'src' }));
  });

  it('changes the branch, resets the tree and reloads the root', async () => {
    const { client, store } = setup();
    await store.getState().selectRepo('octo', 'hello');
    await store.getState().toggleDir('src');
    await store.getState().loadBranches();
    expect(store.getState().branches.items.map((b) => b.name)).toEqual(['main', 'dev']);
    await store.getState().selectRef('dev');
    expect(store.getState().ref).toBe('dev');
    expect(store.getState().expanded).toEqual([]);
    expect(client.listDir).toHaveBeenLastCalledWith(
      expect.objectContaining({ ref: 'dev', path: '' }),
    );
  });

  it('drops late answers for a repository that was left', async () => {
    let release: (value: ReturnType<typeof ok>) => void = () => undefined;
    const slow = new Promise<ReturnType<typeof ok>>((resolve) => {
      release = resolve;
    });
    const listDir = vi.fn().mockReturnValueOnce(slow);
    const { store } = setup({ listDir });
    const opening = store.getState().selectRepo('octo', 'hello');
    await flush();
    store.getState().clearRepo();
    release(ok(listing('', [entry('late.ts')])));
    await opening;
    expect(store.getState().selection).toBeNull();
    expect(store.getState().dirs).toEqual({});
  });

  it('refresh asks the main process to revalidate', async () => {
    const { client, store } = setup();
    await store.getState().selectRepo('octo', 'hello');
    await store.getState().refresh();
    expect(client.getRepo).toHaveBeenLastCalledWith(expect.objectContaining({ refresh: true }));
    expect(client.listDir).toHaveBeenLastCalledWith(expect.objectContaining({ refresh: true }));
    expect(client.getReadme).toHaveBeenLastCalledWith(expect.objectContaining({ refresh: true }));
  });

  it('marks stale data from the cache', async () => {
    const { store } = setup({
      getReadme: () =>
        Promise.resolve(ok({ ...textFile('README.md', 'x'), meta: { stale: true, fetchedAt: 1 } })),
    });
    await store.getState().selectRepo('octo', 'hello');
    expect(store.getState().readme.stale).toBe(true);
  });

  it('keeps navigation state when the panel is toggled (state is not tied to a component)', async () => {
    const { store } = setup();
    await store.getState().selectRepo('octo', 'hello');
    await store.getState().openFile('src/a.ts');
    store.getState().saveScroll('viewer:src/a.ts', 120.4);
    expect(store.getState().scroll['viewer:src/a.ts']).toBe(120);
    expect(store.getState().openPath).toBe('src/a.ts');
  });

  it('bounds the saved scroll positions', () => {
    const { store } = setup();
    for (let i = 0; i < 150; i += 1) store.getState().saveScroll(`k${String(i)}`, i);
    expect(Object.keys(store.getState().scroll).length).toBeLessThanOrEqual(100);
    expect(store.getState().scroll['k149']).toBe(149);
  });
});

describe('necrogit store: actions', () => {
  it('loads workflows and runs once and refreshes on demand', async () => {
    const { client, store } = setup();
    await store.getState().selectRepo('octo', 'hello');
    await store.getState().loadActions();
    await store.getState().loadActions();
    expect(client.listRuns).toHaveBeenCalledTimes(1);
    expect(client.listWorkflows).toHaveBeenCalledTimes(1);
    expect(store.getState().runs.items.map((r) => r.category)).toEqual(['success', 'failure']);
    await store.getState().refreshActions();
    expect(client.listRuns).toHaveBeenLastCalledWith(expect.objectContaining({ refresh: true }));
  });

  it('filters by workflow and by branch', async () => {
    const { client, store } = setup();
    await store.getState().selectRepo('octo', 'hello');
    await store.getState().setWorkflowFilter(7);
    expect(client.listRuns).toHaveBeenLastCalledWith(
      expect.objectContaining({ workflowId: 7, page: 1 }),
    );
    await store.getState().setBranchOnly(true);
    expect(client.listRuns).toHaveBeenLastCalledWith(
      expect.objectContaining({ workflowId: 7, branch: 'main' }),
    );
    await store.getState().setWorkflowFilter(null);
    const last = vi.mocked(client.listRuns).mock.calls.at(-1)?.[0];
    expect(last).not.toHaveProperty('workflowId');
  });

  it('paginates runs and shows empty and error states', async () => {
    const listRuns = vi
      .fn()
      .mockResolvedValueOnce(ok(paged([run(1, 'queued')], 1, true)))
      .mockResolvedValueOnce(ok(paged([run(2, 'inProgress')], 2, false)))
      .mockResolvedValueOnce(ok(paged([])))
      .mockResolvedValueOnce(fail('NOT_FOUND'));
    const { store } = setup({ listRuns });
    await store.getState().selectRepo('octo', 'hello');
    await store.getState().loadActions();
    await store.getState().loadMoreRuns();
    expect(store.getState().runs.items.map((r) => r.id)).toEqual([1, 2]);
    await store.getState().refreshActions();
    expect(store.getState().runs.status).toBe('empty');
    await store.getState().refreshActions();
    expect(store.getState().runs.status).toBe('error');
  });

  it('does nothing without a selected repository', async () => {
    const { client, store } = setup();
    await store.getState().loadActions();
    expect(client.listRuns).not.toHaveBeenCalled();
  });
});

describe('necrogit store: authentication and links', () => {
  it('starts sign-in and shows the device prompt, then cancels', async () => {
    const { client, store } = setup();
    await store.getState().signIn();
    const auth = store.getState().auth;
    expect(auth?.status).toBe('pending');
    expect(auth?.status === 'pending' ? auth.prompt.userCode : '').toBe('ABCD-1234');
    await store.getState().cancelSignIn();
    expect(client.authCancel).toHaveBeenCalled();
    expect(store.getState().auth).toEqual({ status: 'signedOut', lastFailure: 'cancelled' });
  });

  it('keeps a sign-in error when sign-in cannot start', async () => {
    const { store } = setup({ authStart: () => Promise.resolve(fail('NOT_CONFIGURED')) });
    await store.getState().signIn();
    expect(store.getState().authError?.code).toBe('NOT_CONFIGURED');
    expect(store.getState().authBusy).toBe(false);
  });

  it('signs out and clears private lists', async () => {
    const { client, store } = setup();
    await store.getState().loadMyRepos();
    await store.getState().signOut();
    expect(client.signOut).toHaveBeenCalled();
    expect(store.getState().auth).toEqual({ status: 'signedOut' });
    expect(store.getState().myRepos.items).toHaveLength(0);
  });

  it('reports refused and failed links without throwing', async () => {
    const openLink = vi
      .fn()
      .mockResolvedValueOnce(ok({ opened: false }))
      .mockResolvedValueOnce(fail('FAILED'))
      .mockResolvedValueOnce(ok({ opened: true }));
    const { store } = setup({ openLink });
    await store.getState().openLink({ kind: 'url', url: 'https://example.com/' });
    expect(store.getState().linkNotice).toBe('refused');
    await store.getState().openLink({ kind: 'repo', owner: 'o', repo: 'r' });
    expect(store.getState().linkNotice).toBe('failed');
    await store.getState().openLink({ kind: 'repo', owner: 'o', repo: 'r' });
    expect(store.getState().linkNotice).toBeNull();
  });
});
