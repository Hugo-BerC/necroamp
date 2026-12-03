import { describe, expect, it } from 'vitest';
import {
  binaryFileFixture,
  branchesFixture,
  fileFixture,
  largeFileFixture,
  repoFixture,
  rootDirFixture,
  runsFixture,
  searchFixture,
  workflowsFixture,
} from './__fixtures__/fake-fetch-data';
import { createFakeFetch, hangingFetch, type Route } from './__fixtures__/fake-fetch';
import { createGithubService } from './github-service';
import { createMemoryTokenStore } from './auth/token-store';

type Service = ReturnType<typeof createGithubService>;

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const loc = { owner: 'necro-test', repo: 'spectral-amp' } as const;

function setup(route: Route, start = 1_000_000) {
  const clock = { now: start };
  const fake = createFakeFetch(route);
  const service = createGithubService({ fetch: fake.fetch, clientId: null, now: () => clock.now });
  return { service, fake, clock };
}

const routes: Route = (url) => {
  const p = url.pathname;
  if (p === '/search/repositories')
    return { body: searchFixture, headers: { 'x-ratelimit-resource': 'search' } };
  if (p === '/repos/necro-test/spectral-amp')
    return { body: repoFixture, headers: { etag: '"r1"' } };
  if (p === '/repos/necro-test/spectral-amp/branches')
    return {
      body: branchesFixture,
      headers: { link: '<https://api.github.com/x?page=2>; rel="next"' },
    };
  if (p === '/repos/necro-test/spectral-amp/contents') return { body: rootDirFixture };
  if (p === '/repos/necro-test/spectral-amp/contents/src/main.ts')
    return { body: fileFixture('src/main.ts', 'export const x = 1;\n') };
  if (p === '/repos/necro-test/spectral-amp/contents/logo.png') return { body: binaryFileFixture };
  if (p === '/repos/necro-test/spectral-amp/contents/big.bin') return { body: largeFileFixture };
  if (p === '/repos/necro-test/spectral-amp/contents/src')
    return { body: rootDirFixture.slice(0, 1) };
  if (p === '/repos/necro-test/spectral-amp/readme')
    return { body: fileFixture('README.md', '# Hello') };
  if (p === '/repos/necro-test/spectral-amp/actions/workflows') return { body: workflowsFixture };
  if (p === '/repos/necro-test/spectral-amp/actions/runs') return { body: runsFixture };
  if (p === '/repos/necro-test/spectral-amp/actions/workflows/11/runs')
    return { body: { total_count: 1, workflow_runs: runsFixture.workflow_runs.slice(2, 3) } };
  return { status: 404, body: { message: 'Not Found' } };
};

describe('github service: public browsing without sign-in', () => {
  it('reports unavailable auth when no client ID is configured', () => {
    const { service } = setup(routes);
    expect(service.getState()).toEqual({
      auth: { status: 'unavailable', reason: 'NOT_CONFIGURED' },
      rateLimit: { core: null, search: null, retryAt: null },
      online: true,
    });
  });

  it('searches repositories with bounded pages and no auth header', async () => {
    const { service, fake } = setup(routes);
    const result = await service.searchRepos({ requestId: id(1), query: 'amp', page: 1 });
    expect(result.ok && result.data.items.map((r) => r.name)).toEqual([
      'spectral-amp',
      'crypt-player',
    ]);
    expect(result.ok && result.data.hasNext).toBe(true);
    const last = await service.searchRepos({ requestId: id(2), query: 'amp', page: 5 });
    expect(last.ok && last.data.hasNext).toBe(false);
    const call = fake.calls[0];
    expect(call?.url).toBe('https://api.github.com/search/repositories?q=amp&per_page=30&page=1');
    expect(Object.keys(call?.init.headers ?? {}).map((k) => k.toLowerCase())).not.toContain(
      'authorization',
    );
    expect(call?.init.headers['x-github-api-version']).toBe('2022-11-28');
    expect(service.getState().rateLimit.search?.remaining).toBe(59);
  });

  it('gets repository metadata with the default branch, stripping extra fields', async () => {
    const { service } = setup(routes);
    const result = await service.getRepo({ requestId: id(1), ...loc });
    expect(result).toMatchObject({
      ok: true,
      data: { repo: { defaultBranch: 'main', license: 'MIT', stars: 7 } },
    });
    expect(JSON.stringify(result)).not.toContain('avatar');
    expect(JSON.stringify(result)).not.toContain('api.github.com');
  });

  it('lists branches with a next page', async () => {
    const { service } = setup(routes);
    const result = await service.listBranches({ requestId: id(1), ...loc, page: 1 });
    expect(result.ok && result.data).toMatchObject({
      items: [
        { name: 'main', isProtected: true },
        { name: 'feature/eq', isProtected: false },
      ],
      hasNext: true,
      page: 1,
    });
  });

  it('lists a directory lazily, sorted, and drops traversal entries', async () => {
    const { service, fake } = setup(routes);
    const result = await service.listDir({ requestId: id(1), ...loc, ref: 'main', path: '' });
    if (!result.ok) throw new Error(result.error.code);
    expect(result.data.entries.map((e) => e.name)).toEqual([
      '.github',
      'src',
      'package.json',
      'README.md',
      'vendor',
    ]);
    expect(result.data.empty).toBe(false);
    expect(fake.calls[1]?.url).toBe(
      'https://api.github.com/repos/necro-test/spectral-amp/contents?ref=main',
    );
  });

  it('percent-encodes path segments and the ref', async () => {
    const { service, fake } = setup((url) =>
      url.pathname === '/repos/necro-test/spectral-amp' ? { body: repoFixture } : { body: [] },
    );
    await service.listDir({ requestId: id(1), ...loc, ref: 'feature/a b', path: 'docs/my file#1' });
    expect(fake.calls[1]?.url).toBe(
      'https://api.github.com/repos/necro-test/spectral-amp/contents/docs/my%20file%231?ref=feature%2Fa+b',
    );
  });

  it('returns an empty listing for an empty repository', async () => {
    const { service } = setup((url) =>
      url.pathname === '/repos/necro-test/spectral-amp'
        ? { body: repoFixture }
        : { status: 404, body: { message: 'This repository is empty.' } },
    );
    const result = await service.listDir({ requestId: id(1), ...loc, ref: 'main', path: '' });
    expect(result.ok && result.data).toMatchObject({ entries: [], empty: true });
    const conflict = setup((url) =>
      url.pathname === '/repos/necro-test/spectral-amp'
        ? { body: repoFixture }
        : { status: 409, body: { message: 'Git Repository is empty.' } },
    );
    const second = await conflict.service.listDir({
      requestId: id(2),
      ...loc,
      ref: 'main',
      path: '',
    });
    expect(second.ok && second.data.empty).toBe(true);
  });

  it('maps a missing path to NOT_FOUND and a file path to UNSUPPORTED', async () => {
    const { service } = setup(routes);
    const missing = await service.listDir({ requestId: id(1), ...loc, ref: 'main', path: 'nope' });
    expect(missing).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
    const file = await service.listDir({
      requestId: id(2),
      ...loc,
      ref: 'main',
      path: 'src/main.ts',
    });
    expect(file).toMatchObject({ ok: false, error: { code: 'UNSUPPORTED' } });
  });

  it('rejects traversal paths before any request', async () => {
    const { service, fake } = setup(routes);
    const result = await service.getFile({ requestId: id(1), ...loc, ref: 'main', path: '../x' });
    expect(result).toMatchObject({ ok: false, error: { code: 'UNSUPPORTED' } });
    expect(fake.calls).toHaveLength(0);
  });

  it('decodes text files and classifies binary and oversized files', async () => {
    const { service } = setup(routes);
    const text = await service.getFile({
      requestId: id(1),
      ...loc,
      ref: 'main',
      path: 'src/main.ts',
    });
    expect(text.ok && text.data).toMatchObject({
      kind: 'text',
      text: 'export const x = 1;\n',
      name: 'main.ts',
    });
    const binary = await service.getFile({
      requestId: id(2),
      ...loc,
      ref: 'main',
      path: 'logo.png',
    });
    expect(binary.ok && binary.data.kind).toBe('binary');
    expect(binary.ok && 'text' in binary.data).toBe(false);
    const big = await service.getFile({ requestId: id(3), ...loc, ref: 'main', path: 'big.bin' });
    expect(big.ok && big.data).toMatchObject({ kind: 'tooLarge', limit: 1024 * 1024 });
  });

  it('refuses responses beyond the JSON byte cap with TOO_LARGE', async () => {
    const { service } = setup(() => ({
      body: 'x'.repeat(10),
      headers: { 'content-length': String(3 * 1024 * 1024) },
    }));
    const result = await service.getRepo({ requestId: id(1), ...loc });
    expect(result).toMatchObject({ ok: false, error: { code: 'TOO_LARGE' } });
  });

  it('fetches the README', async () => {
    const { service, fake } = setup(routes);
    const result = await service.getReadme({ requestId: id(1), ...loc, ref: 'main', dir: '' });
    expect(result.ok && result.data).toMatchObject({
      kind: 'text',
      text: '# Hello',
      path: 'README.md',
    });
    expect(fake.calls[1]?.url).toBe(
      'https://api.github.com/repos/necro-test/spectral-amp/readme?ref=main',
    );
  });

  it('lists workflows and runs, with workflow filter and categories', async () => {
    const { service, fake } = setup(routes);
    const workflows = await service.listWorkflows({ requestId: id(1), ...loc });
    expect(workflows.ok && workflows.data.items.map((w) => w.name)).toEqual(['CI', 'Release']);
    const runs = await service.listRuns({ requestId: id(2), ...loc, page: 1 });
    expect(runs.ok && runs.data.items.map((r) => r.category)).toEqual([
      'queued',
      'inProgress',
      'success',
      'failure',
      'cancelled',
    ]);
    expect(runs.ok && runs.data.hasNext).toBe(false);
    const filtered = await service.listRuns({
      requestId: id(3),
      ...loc,
      page: 1,
      workflowId: 11,
      branch: 'main',
    });
    expect(filtered.ok && filtered.data.items).toHaveLength(1);
    expect(fake.calls.at(-1)?.url).toBe(
      'https://api.github.com/repos/necro-test/spectral-amp/actions/workflows/11/runs?per_page=30&page=1&branch=main',
    );
  });

  it('maps an unexpected upstream shape to UPSTREAM_INVALID', async () => {
    const { service } = setup(() => ({ body: { surprise: true } }));
    const result = await service.getRepo({ requestId: id(1), ...loc });
    expect(result).toMatchObject({ ok: false, error: { code: 'UPSTREAM_INVALID' } });
  });

  it('maps 403 without a rate limit to FORBIDDEN and 5xx to UPSTREAM_ERROR', async () => {
    const forbidden = setup(() => ({ status: 403, body: { message: 'secret detail' } }));
    const result = await forbidden.service.getRepo({ requestId: id(1), ...loc });
    expect(result).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
    expect(JSON.stringify(result)).not.toContain('secret detail');
    const broken = setup(() => ({ status: 502, body: { message: 'bad gateway' } }));
    expect(await broken.service.getRepo({ requestId: id(2), ...loc })).toMatchObject({
      ok: false,
      error: { code: 'UPSTREAM_ERROR' },
    });
  });
});

describe('github service: public-only scope (ADR 0019)', () => {
  const privateRoutes: Route = (url, init) => {
    if (url.pathname === '/repos/necro-test/spectral-amp')
      return { body: { ...repoFixture, private: true } };
    return routes(url, init);
  };
  const reads = [
    ['getRepo', (s: Service) => s.getRepo({ requestId: id(1), ...loc })],
    ['listBranches', (s: Service) => s.listBranches({ requestId: id(1), ...loc, page: 1 })],
    ['listDir', (s: Service) => s.listDir({ requestId: id(1), ...loc, ref: 'main', path: '' })],
    [
      'getFile',
      (s: Service) => s.getFile({ requestId: id(1), ...loc, ref: 'main', path: 'src/main.ts' }),
    ],
    ['getReadme', (s: Service) => s.getReadme({ requestId: id(1), ...loc, ref: 'main', dir: '' })],
    ['listWorkflows', (s: Service) => s.listWorkflows({ requestId: id(1), ...loc })],
    ['listRuns', (s: Service) => s.listRuns({ requestId: id(1), ...loc, page: 1 })],
  ] as const;

  it.each(reads)(
    '%s reports a private repository as NOT_FOUND when signed out',
    async (_n, run) => {
      const { service, fake } = setup(privateRoutes);
      expect(await run(service)).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
      expect(fake.calls.map((c) => new URL(c.url).pathname)).toEqual([
        '/repos/necro-test/spectral-amp',
      ]);
    },
  );

  it.each(reads)('%s reports a private repository as NOT_FOUND when signed in', async (_n, run) => {
    const store = createMemoryTokenStore();
    await store.write({ token: 'ghu_fake_test_token', login: 'octo', expiresAt: null });
    const fake = createFakeFetch(privateRoutes);
    const service = createGithubService({
      fetch: fake.fetch,
      clientId: 'Iv1.testclientid',
      tokenStore: store,
      now: () => 1_000_000,
    });
    await service.restore();
    expect(service.getState().auth).toMatchObject({ status: 'signedIn' });
    expect(await run(service)).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
    expect(fake.calls.map((c) => new URL(c.url).pathname)).toEqual([
      '/repos/necro-test/spectral-amp',
    ]);
  });

  it('drops private repositories from search results', async () => {
    const { service } = setup((url, init) =>
      url.pathname === '/search/repositories'
        ? {
            body: {
              ...searchFixture,
              items: [repoFixture, { ...repoFixture, name: 'hidden', private: true }],
            },
            headers: { 'x-ratelimit-resource': 'search' },
          }
        : routes(url, init),
    );
    const result = await service.searchRepos({ requestId: id(1), query: 'amp', page: 1 });
    expect(result.ok && result.data.items.map((r) => r.name)).toEqual(['spectral-amp']);
  });

  it('checks repository metadata once for several reads of a public repository', async () => {
    const { service, fake } = setup(routes);
    await service.listDir({ requestId: id(1), ...loc, ref: 'main', path: '' });
    await service.getReadme({ requestId: id(2), ...loc, ref: 'main', dir: '' });
    await service.listRuns({ requestId: id(3), ...loc, page: 1 });
    const repoCalls = fake.calls.filter(
      (c) => new URL(c.url).pathname === '/repos/necro-test/spectral-amp',
    );
    expect(repoCalls).toHaveLength(1);
  });
});

describe('github service: cache, conditional requests and offline', () => {
  it('serves fresh cache hits without network and revalidates with If-None-Match', async () => {
    let notModified = false;
    const { service, fake, clock } = setup((url, init) => {
      if (notModified && init.headers['if-none-match'] === '"r1"') return { status: 304 };
      return routes(url, init);
    });
    await service.getRepo({ requestId: id(1), ...loc });
    await service.getRepo({ requestId: id(2), ...loc });
    expect(fake.calls).toHaveLength(1);
    clock.now += 61_000;
    notModified = true;
    const revalidated = await service.getRepo({ requestId: id(3), ...loc });
    expect(fake.calls).toHaveLength(2);
    expect(revalidated).toMatchObject({
      ok: true,
      data: { meta: { stale: false, fetchedAt: clock.now } },
    });
    await service.getRepo({ requestId: id(4), ...loc, refresh: true });
    expect(fake.calls).toHaveLength(3);
  });

  it('serves stale data offline and reports the offline state', async () => {
    let offline = false;
    const { service, clock } = setup((url, init) => (offline ? 'offline' : routes(url, init)));
    const states: boolean[] = [];
    service.onStateChanged((state) => states.push(state.online));
    const first = await service.getRepo({ requestId: id(1), ...loc });
    const fetchedAt = first.ok ? first.data.meta.fetchedAt : -1;
    offline = true;
    clock.now += 120_000;
    const stale = await service.getRepo({ requestId: id(2), ...loc });
    expect(stale).toMatchObject({ ok: true, data: { meta: { stale: true, fetchedAt } } });
    expect(service.getState().online).toBe(false);
    expect(states).toContain(false);
    const uncached = await service.listBranches({ requestId: id(3), ...loc, page: 1 });
    expect(uncached).toMatchObject({ ok: false, error: { code: 'OFFLINE' } });
    offline = false;
    await service.listBranches({ requestId: id(4), ...loc, page: 1 });
    expect(service.getState().online).toBe(true);
  });
});

describe('github service: rate limits', () => {
  const exhausted = {
    status: 403,
    body: { message: 'API rate limit exceeded' },
    headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '2000' },
  };

  it('returns RATE_LIMITED with retryAt and fails fast until reset', async () => {
    let limited = true;
    const { service, fake, clock } = setup((url, init) =>
      limited ? exhausted : routes(url, init),
    );
    const first = await service.getRepo({ requestId: id(1), ...loc });
    expect(first).toMatchObject({ ok: false, error: { code: 'RATE_LIMITED', retryAt: 2_000_000 } });
    expect(service.getState().rateLimit.core).toEqual({
      limit: 60,
      remaining: 0,
      resetAt: 2_000_000,
    });
    const second = await service.listBranches({ requestId: id(2), ...loc, page: 1 });
    expect(second).toMatchObject({
      ok: false,
      error: { code: 'RATE_LIMITED', retryAt: 2_000_000 },
    });
    expect(fake.calls).toHaveLength(1);
    limited = false;
    clock.now = 2_000_000;
    expect((await service.listBranches({ requestId: id(3), ...loc, page: 1 })).ok).toBe(true);
  });

  it('keeps the search and core buckets separate', async () => {
    const { service, fake } = setup((url, init) =>
      url.pathname === '/search/repositories'
        ? { ...exhausted, headers: { ...exhausted.headers, 'x-ratelimit-resource': 'search' } }
        : routes(url, init),
    );
    await service.searchRepos({ requestId: id(1), query: 'x', page: 1 });
    expect((await service.searchRepos({ requestId: id(2), query: 'y', page: 1 })).ok).toBe(false);
    expect((await service.getRepo({ requestId: id(3), ...loc })).ok).toBe(true);
    expect(fake.calls).toHaveLength(2);
  });

  it('honors a secondary limit retry-after window and serves cache inside it', async () => {
    let secondary = false;
    const { service, fake, clock } = setup((url, init) =>
      secondary
        ? { status: 429, body: { message: 'slow down' }, headers: { 'retry-after': '30' } }
        : routes(url, init),
    );
    await service.getRepo({ requestId: id(1), ...loc });
    secondary = true;
    clock.now += 61_000;
    const stale = await service.getRepo({ requestId: id(2), ...loc });
    expect(stale).toMatchObject({ ok: true, data: { meta: { stale: true } } });
    const blocked = await service.listWorkflows({ requestId: id(3), ...loc });
    expect(blocked).toMatchObject({
      ok: false,
      error: { code: 'RATE_LIMITED', retryAt: clock.now + 30_000 - 0 },
    });
    expect(fake.calls).toHaveLength(2);
  });
});

describe('github service: cancellation and external links', () => {
  it('cancels a request by id', async () => {
    const service = createGithubService({ fetch: hangingFetch, clientId: null });
    const pending = service.getRepo({ requestId: id(1), ...loc });
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(service.cancel(id(1))).toBe(true);
    expect(await pending).toMatchObject({ ok: false, error: { code: 'CANCELLED' } });
    expect(service.cancel(id(1))).toBe(false);
  });

  it('aborts everything on dispose', async () => {
    const service = createGithubService({ fetch: hangingFetch, clientId: null });
    const pending = service.listBranches({ requestId: id(1), ...loc, page: 1 });
    await new Promise((resolve) => setTimeout(resolve, 0));
    service.dispose();
    expect(await pending).toMatchObject({ ok: false, error: { code: 'CANCELLED' } });
  });

  it('builds external targets from structured parts', () => {
    const { service } = setup(routes);
    expect(service.resolveExternal({ kind: 'run', ...loc, runId: 9 })).toEqual({
      url: 'https://github.com/necro-test/spectral-amp/actions/runs/9',
      isGithubHost: true,
    });
    expect(
      service.resolveExternal({ kind: 'file', ...loc, ref: 'main', path: 'src/a b.ts' })?.url,
    ).toBe('https://github.com/necro-test/spectral-amp/blob/main/src/a%20b.ts');
    expect(service.resolveExternal({ kind: 'device-verification' })?.url).toBe(
      'https://github.com/login/device',
    );
    expect(service.resolveExternal({ kind: 'url', url: 'https://example.org/docs' })).toEqual({
      url: 'https://example.org/docs',
      isGithubHost: false,
    });
    expect(
      service.resolveExternal({ kind: 'url', url: 'https://github.com.evil.example/' })
        ?.isGithubHost,
    ).toBe(false);
    expect(service.resolveExternal({ kind: 'url', url: 'https://example.org:444/' })).toBeNull();
  });
});
