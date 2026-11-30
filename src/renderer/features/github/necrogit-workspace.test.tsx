import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_RATE_LIMIT_STATE, type FileContent } from '@shared/github';
import { STRINGS } from '@renderer/app/strings/en';
import {
  counterIds,
  fail,
  fakeClient,
  META,
  ok,
  paged,
  repoDetail,
  run,
  textFile,
} from '@renderer/stores/necrogit-fixtures.test.support';
import {
  createNecrogitStore,
  type GithubClient,
  type NecrogitStore,
} from '@renderer/stores/necrogit-store';
import { NecrogitStoreProvider } from '@renderer/stores/necrogit-store-context';
import { createWorkspaceStore } from '@renderer/stores/workspace-store';
import { WorkspaceStoreProvider } from '@renderer/stores/workspace-store-context';
import { NecrogitWorkspace } from './necrogit-workspace';

const T = STRINGS.necrogit;

interface Harness {
  readonly store: NecrogitStore;
  readonly client: ReturnType<typeof fakeClient>;
  readonly workspace: ReturnType<typeof createWorkspaceStore>;
}

async function mount(overrides: Partial<GithubClient> = {}, open = true): Promise<Harness> {
  const client = fakeClient(overrides);
  const store = createNecrogitStore(client, { newId: counterIds() });
  const workspace = createWorkspaceStore('necrogit');
  await store.getState().init();
  if (open) {
    await store.getState().selectRepo('octo', 'hello');
  }
  render(
    <WorkspaceStoreProvider store={workspace}>
      <NecrogitStoreProvider store={store}>
        <NecrogitWorkspace />
      </NecrogitStoreProvider>
    </WorkspaceStoreProvider>,
  );
  return { store, client, workspace };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('NecroGit workspace: structure and accessibility', () => {
  it('has a labelled workspace, labelled panes and keyboard-reachable controls', async () => {
    await mount();
    expect(screen.getByRole('region', { name: T.name })).toBeInTheDocument();
    for (const name of [T.explorer.heading, T.viewer.heading, T.actions.heading]) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
    expect(screen.getByRole('navigation', { name: T.tabsLabel })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: T.close })).toBeInTheDocument();
    expect(screen.getByRole('tree', { name: T.tree.label })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: T.name })).toHaveFocus();
  });

  it('closes through the workspace store', async () => {
    const { workspace } = await mount();
    await userEvent.click(screen.getByRole('button', { name: T.close }));
    expect(workspace.getState().mode).toBe('player');
  });

  it('switches the narrow-layout pane with the tab buttons', async () => {
    const { store } = await mount();
    await userEvent.click(screen.getByRole('button', { name: T.tabs.actions }));
    expect(store.getState().panel).toBe('actions');
    expect(screen.getByRole('button', { name: T.tabs.actions })).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  it('says so when the bridge is missing', async () => {
    await mount({ getState: () => Promise.resolve(fail('UNAVAILABLE')) }, false);
    expect(await screen.findByText(T.unavailable)).toBeInTheDocument();
  });
});

describe('NecroGit workspace: repository chooser', () => {
  it('opens owner/name, shows metadata, branch and the README', async () => {
    const { client } = await mount({}, false);
    await userEvent.type(screen.getByLabelText(T.explorer.ownerRepoLabel), 'octo/hello');
    await userEvent.click(screen.getByRole('button', { name: T.explorer.open }));
    expect(await screen.findByRole('heading', { name: 'octo/hello' })).toBeInTheDocument();
    expect(screen.getByText(T.repo.defaultBranch('main'))).toBeInTheDocument();
    expect(screen.getByText('A test repository')).toBeInTheDocument();
    expect(screen.getByLabelText(T.repo.branch)).toHaveValue('main');
    expect(await screen.findByRole('heading', { name: 'Hello' })).toBeInTheDocument();
    expect(client.getRepo).toHaveBeenCalledTimes(1);
    const crumbs = screen.getByRole('navigation', { name: T.breadcrumbs.label });
    expect(within(crumbs).getByText('hello')).toHaveAttribute('aria-current', 'page');
  });

  it('rejects text that is not a repository without calling GitHub', async () => {
    const { client } = await mount({}, false);
    await userEvent.type(screen.getByLabelText(T.explorer.ownerRepoLabel), '../../etc');
    await userEvent.click(screen.getByRole('button', { name: T.explorer.open }));
    expect(await screen.findByRole('alert')).toHaveTextContent(T.explorer.invalidInput);
    expect(client.getRepo).not.toHaveBeenCalled();
  });

  it('searches, lists results, pages and opens one', async () => {
    const searchRepos = vi
      .fn()
      .mockResolvedValueOnce(
        ok(
          paged(
            [
              {
                owner: 'octo',
                name: 'hello',
                description: 'Greets',
                isPrivate: true,
                isFork: false,
                isArchived: false,
                stars: 12,
                language: 'Go',
                updatedAt: '2026-01-02T03:04:05Z',
                defaultBranch: 'main',
              },
            ],
            1,
            true,
          ),
        ),
      )
      .mockResolvedValueOnce(ok(paged([], 2, false)));
    await mount({ searchRepos }, false);
    await userEvent.type(screen.getByLabelText(T.explorer.searchLabel), 'hello');
    await userEvent.click(screen.getByRole('button', { name: T.explorer.search }));
    const list = await screen.findByRole('list', { name: T.explorer.resultsLabel });
    expect(within(list).getByText(T.explorer.privateBadge)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: T.loadMore }));
    await userEvent.click(
      within(list).getByRole('button', { name: T.explorer.openRepo('octo/hello') }),
    );
    expect(await screen.findByRole('heading', { name: 'octo/hello' })).toBeInTheDocument();
  });

  it('shows no results and search errors', async () => {
    const searchRepos = vi
      .fn()
      .mockResolvedValueOnce(ok(paged([])))
      .mockResolvedValueOnce(fail('RATE_LIMITED', Date.now() + 60_000));
    await mount({ searchRepos }, false);
    await userEvent.type(screen.getByLabelText(T.explorer.searchLabel), 'zzz');
    await userEvent.click(screen.getByRole('button', { name: T.explorer.search }));
    expect(await screen.findByText(T.explorer.noResults)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: T.explorer.search }));
    expect(await screen.findByRole('alert')).toHaveTextContent(T.errors.RATE_LIMITED);
  });

  it('offers the signed-in user repositories only when signed in', async () => {
    const { client } = await mount({}, false);
    expect(screen.queryByRole('button', { name: T.explorer.modeMine })).toBeNull();
    act(() => {
      client.emit({
        auth: { status: 'signedIn', login: 'octo', persistence: 'secure' },
        rateLimit: EMPTY_RATE_LIMIT_STATE,
        online: true,
      });
    });
    await userEvent.click(await screen.findByRole('button', { name: T.explorer.modeMine }));
    expect(
      await screen.findByRole('button', { name: T.explorer.openRepo('octo/mine') }),
    ).toBeInTheDocument();
  });
});

describe('NecroGit workspace: errors and empty states', () => {
  it.each([
    ['NOT_FOUND', T.errors.NOT_FOUND],
    ['FORBIDDEN', T.errors.FORBIDDEN],
    ['OFFLINE', T.errors.OFFLINE],
    ['AUTH_EXPIRED', T.errors.AUTH_EXPIRED],
    ['RATE_LIMITED', T.errors.RATE_LIMITED],
  ] as const)('shows %s for a repository with a retry', async (code, text) => {
    const getRepo = vi
      .fn()
      .mockResolvedValueOnce(fail(code))
      .mockResolvedValue(ok({ repo: repoDetail(), meta: META }));
    await mount({ getRepo });
    expect((await screen.findAllByRole('alert'))[0]).toHaveTextContent(text);
    await userEvent.click(screen.getAllByRole('button', { name: T.retry })[0] as HTMLElement);
    expect(await screen.findByText(T.repo.defaultBranch('main'))).toBeInTheDocument();
  });

  it('explains a private or missing repository', async () => {
    await mount({ getRepo: () => Promise.resolve(fail('NOT_FOUND')) });
    expect(await screen.findByText(T.repo.notFound)).toBeInTheDocument();
  });

  it('shows the empty repository state', async () => {
    await mount({
      getRepo: () => Promise.resolve(ok({ repo: repoDetail({ isEmpty: true }), meta: META })),
    });
    expect(await screen.findByText(T.repo.empty)).toBeInTheDocument();
    expect(screen.queryByRole('tree')).toBeNull();
  });

  it('shows a missing README as an empty state, not an error', async () => {
    await mount({ getReadme: () => Promise.resolve(fail('NOT_FOUND')) });
    expect(await screen.findByText(T.viewer.noReadme)).toBeInTheDocument();
  });

  it('shows a stale badge for cached data', async () => {
    await mount({
      getReadme: () =>
        Promise.resolve(
          ok({ ...textFile('README.md', '# Hi'), meta: { stale: true, fetchedAt: 1 } }),
        ),
    });
    expect(await screen.findByText(T.notice.stale)).toBeInTheDocument();
  });

  it('announces offline and rate-limit notices and a refused link', async () => {
    const { client, store } = await mount();
    act(() => {
      client.emit({
        auth: { status: 'expired' },
        rateLimit: {
          core: { limit: 60, remaining: 0, resetAt: Date.now() + 3_600_000 },
          search: null,
          retryAt: null,
        },
        online: false,
      });
    });
    const notices = await screen.findByText(T.notice.offline);
    expect(notices).toBeInTheDocument();
    expect(screen.getByText(/GitHub rate limit reached/)).toBeInTheDocument();
    expect(screen.getByText(T.notice.expired)).toBeInTheDocument();
    await store.getState().openLink({ kind: 'repo', owner: 'o', repo: 'r' });
    vi.mocked(client.openLink).mockResolvedValueOnce(ok({ opened: false }));
    await store.getState().openLink({ kind: 'repo', owner: 'o', repo: 'r' });
    expect(await screen.findByText(T.notice.linkRefused)).toBeInTheDocument();
  });
});

describe('NecroGit workspace: file tree and source viewer', () => {
  it('loads folders lazily and opens a file with the keyboard', async () => {
    const { client } = await mount();
    const tree = screen.getByRole('tree', { name: T.tree.label });
    const items = within(tree).getAllByRole('treeitem');
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining('src'),
      expect.stringContaining('README.md'),
      expect.stringContaining('a.ts'),
    ]);
    expect(items[0]).toHaveAttribute('aria-expanded', 'false');
    items[0]?.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => {
      expect(within(tree).getByText('b.ts')).toBeInTheDocument();
    });
    expect(client.listDir).toHaveBeenCalledTimes(2);
    expect(within(tree).getAllByRole('treeitem')[0]).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(document.activeElement?.textContent).toContain('README.md');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(await screen.findByRole('heading', { level: 3, name: 'a.ts' })).toBeInTheDocument();
    expect(client.getFile).toHaveBeenCalledWith(expect.objectContaining({ path: 'a.ts' }));
  });

  it('collapses with ArrowLeft and moves to the parent', async () => {
    await mount();
    const tree = screen.getByRole('tree', { name: T.tree.label });
    within(tree).getAllByRole('treeitem')[0]?.focus();
    await userEvent.keyboard('{ArrowRight}');
    await waitFor(() => {
      expect(within(tree).getByText('b.ts')).toBeInTheDocument();
    });
    await userEvent.keyboard('{ArrowRight}{ArrowLeft}');
    expect(document.activeElement?.textContent).toContain('src');
    await userEvent.keyboard('{ArrowLeft}');
    await waitFor(() => {
      expect(within(tree).queryByText('b.ts')).toBeNull();
    });
  });

  it('shows source with line numbers, the file path, and copies it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const { store } = await mount({
      getFile: (req) => Promise.resolve(ok(textFile(req.path, 'line one\nline two\n'))),
    });
    await store.getState().openFile('src/main.ts');
    expect(await screen.findByRole('heading', { level: 3, name: 'main.ts' })).toBeInTheDocument();
    expect(screen.getByText('src/main.ts', { selector: 'p' })).toBeInTheDocument();
    const region = await screen.findByRole('region', { name: T.viewer.sourceLabel('src/main.ts') });
    expect(region).toHaveAttribute('tabindex', '0');
    const lines = region.querySelectorAll('[data-line]');
    expect(Array.from(lines).map((line) => line.getAttribute('data-line'))).toEqual(['1', '2']);
    expect(lines[0]).toHaveTextContent('line one');
    await userEvent.click(screen.getByRole('button', { name: T.viewer.copy }));
    expect(writeText).toHaveBeenCalledWith('line one\nline two\n');
    expect(await screen.findByText(T.viewer.copied)).toBeInTheDocument();
  });

  it('has no control that edits the file', async () => {
    const { store } = await mount();
    await store.getState().openFile('a.ts');
    await screen.findByRole('heading', { level: 3, name: 'a.ts' });
    expect(screen.queryByRole('textbox', { name: /source|editor|code/i })).toBeNull();
    expect(document.querySelector('[contenteditable]')).toBeNull();
    expect(document.querySelector('textarea')).toBeNull();
  });

  it.each([
    ['binary', T.viewer.binary],
    ['symlink', T.viewer.symlink],
    ['submodule', T.viewer.submodule],
  ] as const)('shows a note for a %s file instead of content', async (kind, text) => {
    const file = { ...textFile('x.bin', ''), kind } as unknown as FileContent;
    const { store } = await mount({ getFile: () => Promise.resolve(ok(file)) });
    await store.getState().openFile('x.bin');
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: T.viewer.copy })).toBeNull();
  });

  it('does not load an oversized file and names the limit', async () => {
    const file = {
      ...textFile('big.log', ''),
      kind: 'tooLarge',
      limit: 1024 * 1024,
    } as unknown as FileContent;
    const { store } = await mount({ getFile: () => Promise.resolve(ok(file)) });
    await store.getState().openFile('big.log');
    expect(await screen.findByText(T.viewer.tooLarge('1.0 MiB'))).toBeInTheDocument();
  });

  it('shows a missing file error with retry', async () => {
    const getFile = vi
      .fn()
      .mockResolvedValueOnce(fail('NOT_FOUND'))
      .mockResolvedValue(ok(textFile('gone.ts', 'back')));
    const { store } = await mount({ getFile });
    await store.getState().openFile('gone.ts');
    expect(await screen.findByRole('alert')).toHaveTextContent(T.errors.NOT_FOUND);
    await userEvent.click(screen.getByRole('button', { name: T.retry }));
    expect(await screen.findByText('back')).toBeInTheDocument();
  });

  it('opens a folder from the breadcrumbs', async () => {
    const { store, client } = await mount();
    await store.getState().openFile('src/b.ts');
    const crumbs = await screen.findByRole('navigation', { name: T.breadcrumbs.label });
    await userEvent.click(within(crumbs).getByRole('button', { name: 'src' }));
    expect(client.getReadme).toHaveBeenLastCalledWith(expect.objectContaining({ dir: 'src' }));
    expect(store.getState().viewer).toBe('readme');
  });
});

describe('NecroGit workspace: README safety', () => {
  const HOSTILE = [
    '# Title',
    '<script>window.__pwned = true</script>',
    '<iframe src="https://evil.example"></iframe>',
    '<img src="https://evil.example/track.png" onerror="window.__pwned = true">',
    '![remote](https://evil.example/pixel.png)',
    '[web](https://example.com/page)',
    '[js](javascript:alert(1))',
    '[http](http://example.com)',
    '[guide](docs/guide.md)',
    '<a href="https://evil.example">raw anchor</a>',
  ].join('\n\n');

  async function mountHostile() {
    const result = await mount({
      getReadme: () => Promise.resolve(ok(textFile('README.md', HOSTILE))),
    });
    await screen.findByText('Title');
    return result;
  }

  it('renders no scripts, frames, images or raw anchors from repository content', async () => {
    await mountHostile();
    const markdown = document.querySelector('[data-part="necrogit-markdown"]');
    expect(markdown).not.toBeNull();
    expect(
      markdown?.querySelector('script, iframe, img, object, embed, link, style, a[href]'),
    ).toBeNull();
    expect((window as unknown as { __pwned?: boolean }).__pwned).toBeUndefined();
    expect(markdown).toHaveTextContent('<script>window.__pwned = true</script>');
    expect(markdown).toHaveTextContent(T.viewer.imageAlt('remote'));
  });

  it('opens https links only through the store, and ignores unsafe schemes', async () => {
    const { client } = await mountHostile();
    expect(screen.queryByRole('link', { name: 'js' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'http' })).toBeNull();
    await userEvent.click(screen.getByRole('link', { name: /web/ }));
    expect(client.openLink).toHaveBeenCalledWith({ kind: 'url', url: 'https://example.com/page' });
  });

  it('opens relative links inside the repository viewer', async () => {
    const { client } = await mountHostile();
    await userEvent.click(screen.getByRole('link', { name: 'guide' }));
    expect(client.getFile).toHaveBeenCalledWith(expect.objectContaining({ path: 'docs/guide.md' }));
  });
});

describe('NecroGit workspace: Actions', () => {
  it('shows every status distinctly with text, and filters by workflow', async () => {
    const runs = [
      run(1, 'queued'),
      run(2, 'inProgress'),
      run(3, 'success'),
      run(4, 'failure'),
      run(5, 'cancelled'),
    ];
    const listRuns = vi.fn(() => Promise.resolve(ok(paged(runs))));
    const { client } = await mount({ listRuns });
    const list = await screen.findByRole('list', { name: T.actions.listLabel });
    const labels = Array.from(list.querySelectorAll('[data-part="necrogit-run-status"]')).map(
      (node) => node.textContent,
    );
    expect(labels).toEqual(
      expect.arrayContaining([
        expect.stringContaining(T.actions.status.queued),
        expect.stringContaining(T.actions.status.inProgress),
        expect.stringContaining(T.actions.status.success),
        expect.stringContaining(T.actions.status.failure),
        expect.stringContaining(T.actions.status.cancelled),
      ]),
    );
    expect(new Set(labels).size).toBe(5);
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('CI #1');
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent(T.actions.branch('main'));
    await userEvent.selectOptions(screen.getByLabelText(T.actions.workflowLabel), 'CI');
    expect(client.listRuns).toHaveBeenLastCalledWith(expect.objectContaining({ workflowId: 7 }));
    await userEvent.click(screen.getByRole('checkbox', { name: T.actions.branchOnly('main') }));
    expect(client.listRuns).toHaveBeenLastCalledWith(expect.objectContaining({ branch: 'main' }));
  });

  it('links a run to GitHub through the validated navigation API', async () => {
    const { client } = await mount();
    await userEvent.click(
      await screen.findByRole('button', { name: T.actions.openRunNamed('CI #1') }),
    );
    expect(client.openLink).toHaveBeenCalledWith({
      kind: 'run',
      owner: 'octo',
      repo: 'hello',
      runId: 1,
    });
  });

  it('refreshes, and shows loading, empty and error states', async () => {
    const listRuns = vi
      .fn()
      .mockResolvedValueOnce(ok(paged([])))
      .mockResolvedValueOnce(fail('RATE_LIMITED', Date.now() + 1000))
      .mockResolvedValue(ok(paged([run(9, 'success')])));
    await mount({ listRuns });
    expect(await screen.findByText(T.actions.none)).toBeInTheDocument();
    await userEvent.click(
      document.querySelector('[data-part="necrogit-actions-refresh"]') as HTMLElement,
    );
    const alert = await screen.findAllByRole('alert');
    expect(alert.some((node) => node.textContent?.includes(T.errors.RATE_LIMITED))).toBe(true);
    await userEvent.click(screen.getAllByRole('button', { name: T.retry })[0] as HTMLElement);
    expect(await screen.findByText('CI #9')).toBeInTheDocument();
  });

  it('offers no way to dispatch, cancel or rerun a workflow', async () => {
    await mount();
    await screen.findByRole('list', { name: T.actions.listLabel });
    const names = screen.getAllByRole('button').map((button) => button.textContent ?? '');
    expect(
      names.filter((name) => /re-?run|dispatch|cancel run|stop run|trigger/i.test(name)),
    ).toEqual([]);
    expect(screen.getByText(T.actions.readOnly)).toBeInTheDocument();
  });

  it('asks for a repository first', async () => {
    await mount({}, false);
    expect(screen.getAllByText(T.actions.selectRepo).length).toBeGreaterThan(0);
  });
});

describe('NecroGit workspace: sign-in', () => {
  it('shows the signed-out state and starts sign-in with the code, address and expiry', async () => {
    const { client } = await mount({}, false);
    expect(screen.getByText(T.auth.signedOut)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: T.auth.signIn }));
    const code = await screen.findByText('ABCD-1234');
    expect(code).toBeInTheDocument();
    expect(screen.getByText('https://github.com/login/device')).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent(/Code expires in \d+:\d{2}/);
    expect(document.querySelector('[data-part="necrogit-device"]')).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: T.auth.openAddress }));
    expect(client.openLink).toHaveBeenCalledWith({ kind: 'device-verification' });
    await userEvent.click(screen.getByRole('button', { name: T.auth.cancel }));
    expect(client.authCancel).toHaveBeenCalled();
    expect(await screen.findByText(T.auth.failure.cancelled)).toBeInTheDocument();
  });

  it('shows signed-in, session-only and sign-out', async () => {
    const { client } = await mount({}, false);
    act(() => {
      client.emit({
        auth: { status: 'signedIn', login: 'octo', persistence: 'session-only' },
        rateLimit: EMPTY_RATE_LIMIT_STATE,
        online: true,
      });
    });
    expect(await screen.findByText(T.auth.signedIn('octo'))).toBeInTheDocument();
    expect(screen.getByText(T.auth.sessionOnly)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: T.auth.signOut }));
    expect(client.signOut).toHaveBeenCalled();
    expect(await screen.findByText(T.auth.signedOut)).toBeInTheDocument();
  });

  it('shows that sign-in is not configured while browsing stays available', async () => {
    const { client } = await mount({}, false);
    act(() => {
      client.emit({
        auth: { status: 'unavailable', reason: 'NOT_CONFIGURED' },
        rateLimit: EMPTY_RATE_LIMIT_STATE,
        online: true,
      });
    });
    expect(await screen.findByText(T.auth.unavailable)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: T.auth.signIn })).toBeNull();
    expect(screen.getByLabelText(T.explorer.ownerRepoLabel)).toBeEnabled();
  });

  it('shows an error when sign-in cannot start', async () => {
    await mount({ authStart: () => Promise.resolve(fail('OFFLINE')) }, false);
    await userEvent.click(screen.getByRole('button', { name: T.auth.signIn }));
    const alerts = await screen.findAllByRole('alert');
    expect(alerts.some((node) => node.textContent === T.errors.OFFLINE)).toBe(true);
  });

  it('never renders a token or client id', async () => {
    const { client } = await mount({}, false);
    act(() => {
      client.emit({
        auth: { status: 'signedIn', login: 'octo', persistence: 'secure' },
        rateLimit: EMPTY_RATE_LIMIT_STATE,
        online: true,
      });
    });
    await screen.findByText(T.auth.signedIn('octo'));
    expect(document.body.textContent).not.toMatch(/gh[pousr]_|token|client[_ ]?id/i);
  });
});
