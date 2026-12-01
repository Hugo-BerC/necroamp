import { describe, expect, it } from 'vitest';
import { createFakeFetch, type FakeReply } from '../__fixtures__/fake-fetch';
import {
  FAKE_CLIENT_ID,
  FAKE_TOKEN,
  deviceCodeFixture,
  repoFixture,
} from '../__fixtures__/fake-fetch-data';
import { createGithubService } from '../github-service';
import { createMemoryTokenStore, type GithubTokenStore } from './token-store';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const loc = { owner: 'necro-test', repo: 'spectral-amp' } as const;

/** Mocked device-flow server. This is NOT real GitHub authentication. */
function mockedGithub(tokenReplies: FakeReply[]) {
  const clock = { now: 1_000_000 };
  const sleeps: number[] = [];
  const pending = [...tokenReplies];
  let unauthorized = false;
  const fake = createFakeFetch((url, init) => {
    if (url.pathname === '/login/device/code') return { body: deviceCodeFixture };
    if (url.pathname === '/login/oauth/access_token') {
      return pending.shift() ?? { body: { error: 'authorization_pending' } };
    }
    if (url.pathname === '/user')
      return { body: { login: 'necro-tester', id: 1, email: 'x@example.invalid' } };
    if (unauthorized && init.headers.authorization !== undefined)
      return { status: 401, body: { message: 'Bad credentials' } };
    return { body: repoFixture, headers: { etag: '"e"' } };
  });
  const sleep = (ms: number) => {
    sleeps.push(ms);
    clock.now += ms;
    return Promise.resolve();
  };
  return {
    clock,
    sleeps,
    fake,
    setUnauthorized: () => {
      unauthorized = true;
    },
    make: (store: GithubTokenStore = createMemoryTokenStore('secure')) =>
      createGithubService({
        fetch: fake.fetch,
        clientId: FAKE_CLIENT_ID,
        tokenStore: store,
        now: () => clock.now,
        sleep,
      }),
  };
}

async function settle(): Promise<void> {
  for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('device flow (mocked)', () => {
  it('starts signed out and returns a prompt without the device code', async () => {
    const gh = mockedGithub([]);
    const service = gh.make();
    expect(service.getState().auth).toEqual({ status: 'signedOut' });
    const outcome = await service.authStart();
    expect(outcome).toEqual({
      ok: true,
      data: {
        userCode: 'WDJB-MJHT',
        verificationUri: 'https://github.com/login/device',
        expiresAt: 1_900_000,
        intervalSeconds: 5,
      },
    });
    expect(JSON.stringify(service.getState())).not.toContain('test-device-code');
    const body = gh.fake.calls[0]?.init.body ?? '';
    expect(body).toBe(`client_id=${encodeURIComponent(FAKE_CLIENT_ID)}`);
    expect(body).not.toMatch(/secret/i);
    service.authCancel();
  });

  it('polls, honors slow_down, signs in, persists securely and never exposes the token', async () => {
    const gh = mockedGithub([
      { body: { error: 'authorization_pending' } },
      { body: { error: 'slow_down', interval: 10 } },
      { body: { access_token: FAKE_TOKEN, token_type: 'bearer', scope: '' } },
    ]);
    const store = createMemoryTokenStore('secure');
    const service = gh.make(store);
    const states: string[] = [];
    service.onStateChanged((state) => states.push(JSON.stringify(state)));
    await service.authStart();
    await settle();
    expect(gh.sleeps).toEqual([5000, 5000, 10_000]);
    expect(service.getState().auth).toEqual({
      status: 'signedIn',
      login: 'necro-tester',
      persistence: 'secure',
    });
    expect(store.stored()).toEqual({ token: FAKE_TOKEN, login: 'necro-tester', expiresAt: null });
    for (const state of states) expect(state).not.toContain(FAKE_TOKEN);

    await service.getRepo({ requestId: id(1), ...loc });
    const apiCall = gh.fake.calls.at(-1);
    expect(apiCall?.init.headers.authorization).toBe(`Bearer ${FAKE_TOKEN}`);
    const tokenPosts = gh.fake.calls.filter((c) => c.url.includes('access_token'));
    expect(tokenPosts.every((c) => c.init.headers.authorization === undefined)).toBe(true);
  });

  it('keeps the token session-only when secure storage is unavailable', async () => {
    const gh = mockedGithub([{ body: { access_token: FAKE_TOKEN } }]);
    const store = createMemoryTokenStore('session-only');
    const service = gh.make(store);
    await service.authStart();
    await settle();
    expect(service.getState().auth).toMatchObject({
      status: 'signedIn',
      persistence: 'session-only',
    });
    expect(store.stored()).toBeNull();
  });

  it('fails closed when the store throws', async () => {
    const gh = mockedGithub([{ body: { access_token: FAKE_TOKEN } }]);
    const store: GithubTokenStore = {
      persistence: () => Promise.resolve('secure'),
      read: () => Promise.reject(new Error('x')),
      write: () => Promise.reject(new Error('keyring locked')),
      clear: () => Promise.reject(new Error('x')),
    };
    const service = gh.make(store);
    await service.authStart();
    await settle();
    expect(service.getState().auth).toMatchObject({
      status: 'signedIn',
      persistence: 'session-only',
    });
    await service.signOut();
    expect(service.getState().auth).toEqual({ status: 'signedOut' });
  });

  it.each([
    ['access_denied', 'denied'],
    ['expired_token', 'expired'],
    ['device_flow_disabled', 'failed'],
  ])('maps %s to signedOut with lastFailure %s', async (error, failure) => {
    const gh = mockedGithub([{ body: { error } }]);
    const service = gh.make();
    await service.authStart();
    await settle();
    expect(service.getState().auth).toEqual({ status: 'signedOut', lastFailure: failure });
  });

  it('stops at the device code expiry', async () => {
    const gh = mockedGithub([]);
    const service = gh.make();
    await service.authStart();
    await settle();
    // 900 s expiry at 5 s interval: the loop ends without a token.
    for (let i = 0; i < 20 && service.getState().auth.status === 'pending'; i += 1) await settle();
    expect(service.getState().auth).toEqual({ status: 'signedOut', lastFailure: 'expired' });
  });

  it('cancels a pending flow', async () => {
    const gh = mockedGithub([]);
    const service = createGithubService({
      fetch: gh.fake.fetch,
      clientId: FAKE_CLIENT_ID,
      tokenStore: createMemoryTokenStore(),
      now: () => gh.clock.now,
      sleep: (_ms, signal) =>
        new Promise((resolve) => signal.addEventListener('abort', () => resolve(), { once: true })),
    });
    await service.authStart();
    expect(service.getState().auth.status).toBe('pending');
    expect(service.authCancel()).toBe(true);
    await settle();
    expect(service.getState().auth).toEqual({ status: 'signedOut', lastFailure: 'cancelled' });
    expect(service.authCancel()).toBe(false);
  });

  it('rejects a verification URI other than github.com/login/device', async () => {
    const fake = createFakeFetch((url) =>
      url.pathname === '/login/device/code'
        ? { body: { ...deviceCodeFixture, verification_uri: 'https://evil.example/login/device' } }
        : { body: {} },
    );
    const service = createGithubService({ fetch: fake.fetch, clientId: FAKE_CLIENT_ID });
    expect(await service.authStart()).toMatchObject({
      ok: false,
      error: { code: 'UPSTREAM_ERROR' },
    });
    expect(service.getState().auth.status).toBe('signedOut');
  });

  it('reports NOT_CONFIGURED without a client ID and makes no request', async () => {
    const fake = createFakeFetch(() => ({ body: {} }));
    const service = createGithubService({ fetch: fake.fetch, clientId: null });
    expect(await service.authStart()).toMatchObject({
      ok: false,
      error: { code: 'NOT_CONFIGURED' },
    });
    expect(fake.calls).toHaveLength(0);
  });

  it('reports OFFLINE when the device-code request cannot reach GitHub', async () => {
    const fake = createFakeFetch(() => 'offline');
    const service = createGithubService({ fetch: fake.fetch, clientId: FAKE_CLIENT_ID });
    expect(await service.authStart()).toMatchObject({ ok: false, error: { code: 'OFFLINE' } });
  });
});

describe('token lifecycle (mocked)', () => {
  it('expires on 401, clears storage and cache partition, and continues anonymously', async () => {
    const gh = mockedGithub([{ body: { access_token: FAKE_TOKEN } }]);
    const store = createMemoryTokenStore('secure');
    const service = gh.make(store);
    await service.authStart();
    await settle();
    gh.setUnauthorized();
    gh.clock.now += 120_000;
    expect(await service.getRepo({ requestId: id(1), ...loc })).toMatchObject({
      ok: false,
      error: { code: 'AUTH_EXPIRED' },
    });
    expect(service.getState().auth).toEqual({ status: 'expired' });
    await settle();
    expect(store.stored()).toBeNull();
    const anonymous = await service.getRepo({ requestId: id(2), ...loc });
    expect(anonymous.ok).toBe(true);
    expect(gh.fake.calls.at(-1)?.init.headers.authorization).toBeUndefined();
  });

  it('treats a token as expired at its expiry time', async () => {
    const gh = mockedGithub([{ body: { access_token: FAKE_TOKEN, expires_in: 3600 } }]);
    const service = gh.make();
    await service.authStart();
    await settle();
    expect(service.getState().auth.status).toBe('signedIn');
    gh.clock.now += 3_600_000;
    await service.getRepo({ requestId: id(1), ...loc });
    expect(gh.fake.calls.at(-1)?.init.headers.authorization).toBeUndefined();
    expect(service.getState().auth).toEqual({ status: 'expired' });
  });

  it('restores a stored credential without a network call, and drops expired ones', async () => {
    const gh = mockedGithub([]);
    const store = createMemoryTokenStore('secure');
    await store.write({ token: FAKE_TOKEN, login: 'necro-tester', expiresAt: null });
    const service = gh.make(store);
    await service.restore();
    expect(service.getState().auth).toEqual({
      status: 'signedIn',
      login: 'necro-tester',
      persistence: 'secure',
    });
    expect(gh.fake.calls).toHaveLength(0);

    await store.write({ token: FAKE_TOKEN, login: 'necro-tester', expiresAt: 1 });
    const second = gh.make(store);
    await second.restore();
    expect(second.getState().auth).toEqual({ status: 'expired' });
    expect(store.stored()).toBeNull();
  });

  it('ignores malformed stored data', async () => {
    const gh = mockedGithub([]);
    const store: GithubTokenStore = {
      ...createMemoryTokenStore('secure'),
      read: () => Promise.resolve({ token: '', login: 'x y' } as never),
    };
    const service = gh.make(store);
    await service.restore();
    expect(service.getState().auth).toEqual({ status: 'signedOut' });
  });

  it('signs out: clears memory, storage and the authenticated cache', async () => {
    const gh = mockedGithub([{ body: { access_token: FAKE_TOKEN } }]);
    const store = createMemoryTokenStore('secure');
    const service = gh.make(store);
    await service.authStart();
    await settle();
    await service.getRepo({ requestId: id(1), ...loc });
    const callsBefore = gh.fake.calls.length;
    await service.signOut();
    expect(service.getState().auth).toEqual({ status: 'signedOut' });
    expect(store.stored()).toBeNull();
    await service.getRepo({ requestId: id(2), ...loc });
    expect(gh.fake.calls.length).toBe(callsBefore + 1);
    expect(gh.fake.calls.at(-1)?.init.headers.authorization).toBeUndefined();
  });
});

describe('GitHub App expiring user tokens and access boundaries (mocked)', () => {
  const REFRESH = 'ghr_test-refresh-token-must-never-be-kept';
  const expiring = {
    access_token: FAKE_TOKEN,
    token_type: 'bearer',
    expires_in: 28_800,
    refresh_token: REFRESH,
    refresh_token_expires_in: 15_897_600,
  };

  it('keeps no refresh token and never sends a client secret', async () => {
    const gh = mockedGithub([{ body: expiring }]);
    const store = createMemoryTokenStore('secure');
    const service = gh.make(store);
    const states: string[] = [];
    service.onStateChanged((state) => states.push(JSON.stringify(state)));
    await service.authStart();
    await settle();
    expect(service.getState().auth.status).toBe('signedIn');
    expect(store.stored()).toEqual({
      token: FAKE_TOKEN,
      login: 'necro-tester',
      expiresAt: gh.clock.now + 28_800_000,
    });
    expect(JSON.stringify(store.stored())).not.toContain(REFRESH);
    for (const state of states) expect(state).not.toContain(REFRESH);
    const sent = JSON.stringify(gh.fake.calls.map((c) => [c.url, c.init.body, c.init.headers]));
    expect(sent).not.toContain(REFRESH);
    expect(sent).not.toMatch(/client_secret|refresh_token/);
  });

  it('ends an expired 8 hour session cleanly and allows a fresh device flow', async () => {
    const gh = mockedGithub([{ body: expiring }, { body: { access_token: 'ghu_second-token' } }]);
    const store = createMemoryTokenStore('secure');
    const service = gh.make(store);
    await service.authStart();
    await settle();
    gh.clock.now += 28_800_000;
    const anonymous = await service.getRepo({ requestId: id(1), ...loc });
    expect(anonymous.ok).toBe(true);
    expect(gh.fake.calls.at(-1)?.init.headers.authorization).toBeUndefined();
    expect(service.getState().auth).toEqual({ status: 'expired' });
    await settle();
    expect(store.stored()).toBeNull();
    const refreshCalls = gh.fake.calls.filter((c) => (c.init.body ?? '').includes('refresh'));
    expect(refreshCalls).toHaveLength(0);
    await service.authStart();
    await settle();
    expect(service.getState().auth).toMatchObject({ status: 'signedIn', login: 'necro-tester' });
    expect(store.stored()?.token).toBe('ghu_second-token');
  });

  it('treats a revoked token (401) on a non-repository call as signed out too', async () => {
    const gh = mockedGithub([{ body: expiring }]);
    const store = createMemoryTokenStore('secure');
    const service = gh.make(store);
    await service.authStart();
    await settle();
    gh.setUnauthorized();
    expect(await service.listWorkflows({ requestId: id(1), ...loc })).toMatchObject({
      ok: false,
      error: { code: 'AUTH_EXPIRED' },
    });
    expect(service.getState().auth).toEqual({ status: 'expired' });
    await settle();
    expect(store.stored()).toBeNull();
    expect(JSON.stringify(service.getState())).not.toContain(FAKE_TOKEN);
  });

  it('hides private repositories the app cannot reach and keeps the session', async () => {
    const clock = { now: 1_000_000 };
    const fake = createFakeFetch((url, init) => {
      if (url.pathname === '/login/device/code') return { body: deviceCodeFixture };
      if (url.pathname === '/login/oauth/access_token')
        return { body: { access_token: FAKE_TOKEN } };
      if (url.pathname === '/user') return { body: { login: 'necro-tester' } };
      if (init.headers.authorization === undefined)
        return { status: 404, body: { message: 'Not Found' } };
      if (url.pathname.endsWith('/not-installed'))
        return { status: 403, body: { message: 'Resource not accessible by integration' } };
      return { status: 404, body: { message: 'Not Found' } };
    });
    const service = createGithubService({
      fetch: fake.fetch,
      clientId: FAKE_CLIENT_ID,
      tokenStore: createMemoryTokenStore('secure'),
      now: () => clock.now,
      sleep: (ms) => {
        clock.now += ms;
        return Promise.resolve();
      },
    });
    await service.authStart();
    await settle();
    const hidden = await service.getRepo({ requestId: id(1), owner: 'acme', repo: 'private-one' });
    expect(hidden).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
    const forbidden = await service.getRepo({
      requestId: id(2),
      owner: 'acme',
      repo: 'not-installed',
    });
    expect(forbidden).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
    expect(service.getState().auth).toMatchObject({ status: 'signedIn' });
    expect(JSON.stringify([hidden, forbidden])).not.toContain('Resource not accessible');
  });
});
