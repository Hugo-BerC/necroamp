import { describe, expect, it, vi } from 'vitest';
import { EMPTY_RATE_LIMIT_STATE } from '@shared/github';
import { createGithubClient } from './github-client';

const ID = '00000000-0000-4000-8000-000000000001';
const META = { stale: false, fetchedAt: 1 };

function host(group: Record<string, unknown> | undefined) {
  return { necroamp: group === undefined ? undefined : { github: group } };
}

describe('createGithubClient', () => {
  it('reports an unavailable bridge for every call', async () => {
    for (const client of [
      createGithubClient({}),
      createGithubClient(host(undefined)),
      createGithubClient(host({})),
    ]) {
      expect(await client.getState()).toEqual({ ok: false, error: { code: 'UNAVAILABLE' } });
      expect(await client.authStart()).toEqual({ ok: false, error: { code: 'UNAVAILABLE' } });
      await expect(client.cancel(ID)).resolves.toBeUndefined();
      const off = client.onStateChanged(() => undefined);
      expect(() => {
        off();
      }).not.toThrow();
    }
  });

  it('unwraps the state envelope', async () => {
    const state = {
      auth: { status: 'signedOut' },
      rateLimit: EMPTY_RATE_LIMIT_STATE,
      online: true,
    };
    const getState = vi.fn(() => Promise.resolve({ ok: true, data: state }));
    const client = createGithubClient(host({ getState }));
    expect(await client.getState()).toEqual({ ok: true, data: state });
  });

  it('unwraps an outcome and passes the request through', async () => {
    const searchRepos = vi.fn(() =>
      Promise.resolve({
        ok: true,
        data: { ok: true, data: { items: [], page: 1, hasNext: false, meta: META } },
      }),
    );
    const client = createGithubClient(host({ searchRepos }));
    const request = { requestId: ID, scope: 'search', query: 'x', page: 1 };
    const result = await client.searchRepos(request);
    expect(result).toEqual({ ok: true, data: { items: [], page: 1, hasNext: false, meta: META } });
    expect(searchRepos).toHaveBeenCalledWith(request);
  });

  it('keeps the error code and retry time of an outcome', async () => {
    const getRepo = vi.fn(() =>
      Promise.resolve({
        ok: true,
        data: { ok: false, error: { code: 'RATE_LIMITED', message: 'x', retryAt: 99 } },
      }),
    );
    const client = createGithubClient(host({ getRepo }));
    expect(await client.getRepo({ requestId: ID, scope: 'repo', owner: 'o', repo: 'r' })).toEqual({
      ok: false,
      error: { code: 'RATE_LIMITED', retryAt: 99 },
    });
  });

  it('distinguishes IPC errors, invalid shapes and exceptions without leaking text', async () => {
    const ipcError = vi.fn(() =>
      Promise.resolve({
        ok: false,
        error: { code: 'INTERNAL', message: 'An internal error occurred.' },
      }),
    );
    const wrongShape = vi.fn(() => Promise.resolve({ ok: true, data: { token: 'secret-token' } }));
    const throwing = vi.fn(() => Promise.reject(new Error('C:\\secret\\path')));
    const extra = vi.fn(() =>
      Promise.resolve({
        ok: true,
        data: {
          auth: { status: 'signedOut' },
          rateLimit: EMPTY_RATE_LIMIT_STATE,
          online: true,
          token: 'x',
        },
      }),
    );
    const invalidPayload = vi.fn(() =>
      Promise.resolve({
        ok: false,
        error: { code: 'INVALID_PAYLOAD', message: 'The request payload is invalid.' },
      }),
    );
    const cases = [
      [ipcError, 'FAILED'],
      [throwing, 'FAILED'],
      [wrongShape, 'INVALID_RESPONSE'],
      [extra, 'INVALID_RESPONSE'],
      [invalidPayload, 'INVALID_REQUEST'],
    ] as const;
    for (const [getState, code] of cases) {
      const result = await createGithubClient(host({ getState })).getState();
      expect(result).toEqual({ ok: false, error: { code } });
      expect(JSON.stringify(result)).not.toMatch(/secret/);
    }
  });

  it('maps the link call to the bridge method name', async () => {
    const openExternal = vi.fn(() =>
      Promise.resolve({ ok: true, data: { ok: true, data: { opened: true } } }),
    );
    const client = createGithubClient(host({ openExternal }));
    const result = await client.openLink({ kind: 'url', url: 'https://example.com/' });
    expect(result).toEqual({ ok: true, data: { opened: true } });
    expect(openExternal).toHaveBeenCalledWith({ kind: 'url', url: 'https://example.com/' });
  });

  it('delivers only valid state events and unsubscribes', () => {
    const off = vi.fn();
    let push: (payload: unknown) => void = () => undefined;
    const onStateChanged = vi.fn((listener: (payload: unknown) => void) => {
      push = listener;
      return off;
    });
    const client = createGithubClient(host({ onStateChanged }));
    const listener = vi.fn();
    const stop = client.onStateChanged(listener);
    push({ auth: { status: 'signedOut' }, rateLimit: EMPTY_RATE_LIMIT_STATE, online: true });
    push({
      auth: { status: 'signedIn', login: 'a', persistence: 'secure', token: 'leak' },
      rateLimit: EMPTY_RATE_LIMIT_STATE,
      online: true,
    });
    push('garbage');
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    expect(off).toHaveBeenCalledTimes(1);
  });
});
