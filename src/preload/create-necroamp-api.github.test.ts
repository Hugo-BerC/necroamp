import { describe, expect, it, vi } from 'vitest';
import { IPC_CHANNELS, IPC_EVENT_CHANNELS, createIpcError } from '@shared/ipc';
import { createNecroampApi, type SubscribeChannel } from './create-necroamp-api';

const INTERNAL = { ok: false, error: createIpcError('INTERNAL') };
const INVALID = { ok: false, error: createIpcError('INVALID_PAYLOAD') };
const REQUEST_ID = '00000000-0000-4000-8000-000000000001';
type Call = (...args: unknown[]) => Promise<unknown>;

describe('github bridge', () => {
  it('exposes a frozen, closed method list with no token or generic sender', () => {
    const api = createNecroampApi(() => Promise.resolve(undefined));
    expect(Object.keys(api.github)).toEqual([
      'getState',
      'searchRepos',
      'getRepo',
      'listBranches',
      'listDir',
      'getFile',
      'getReadme',
      'listWorkflows',
      'listRuns',
      'listMyRepos',
      'openExternal',
      'cancel',
      'authStart',
      'authCancel',
      'signOut',
      'onStateChanged',
    ]);
    expect(Object.isFrozen(api.github)).toBe(true);
    expect(JSON.stringify(Object.keys(api.github))).not.toMatch(/token|invoke|send|fetch/i);
  });

  it('no-argument calls use their channel and reject extra arguments', async () => {
    const invoke = vi.fn(() => Promise.resolve(undefined));
    const api = createNecroampApi(invoke);
    expect(await api.github.getState()).toEqual(INTERNAL);
    expect(invoke).toHaveBeenLastCalledWith(IPC_CHANNELS.githubGetState);
    await api.github.authStart();
    expect(invoke).toHaveBeenLastCalledWith(IPC_CHANNELS.githubAuthStart);
    await api.github.signOut();
    expect(invoke).toHaveBeenLastCalledWith(IPC_CHANNELS.githubSignOut);
    invoke.mockClear();
    expect(await (api.github.signOut as Call)('x')).toEqual(INVALID);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('forwards only the parsed request fields', async () => {
    const invoke = vi.fn(() => Promise.resolve(undefined));
    const api = createNecroampApi(invoke);
    await (api.github.getRepo as Call)({
      requestId: REQUEST_ID,
      owner: 'octocat',
      repo: 'hello',
    });
    expect(invoke).toHaveBeenCalledWith(IPC_CHANNELS.githubGetRepo, {
      requestId: REQUEST_ID,
      owner: 'octocat',
      repo: 'hello',
    });
  });

  it.each([
    ['getRepo', { requestId: REQUEST_ID, owner: 'octocat', repo: 'hello', token: 'x' }],
    ['getRepo', { requestId: 'nope', owner: 'octocat', repo: 'hello' }],
    ['getFile', { requestId: REQUEST_ID, owner: 'o', repo: 'r', ref: 'main', path: '../etc' }],
    ['searchRepos', { requestId: REQUEST_ID, query: '', page: 1 }],
    ['openExternal', { kind: 'url', url: 'http://github.com/' }],
    ['openExternal', { kind: 'url', url: 'file:///C:/Windows' }],
    ['openExternal', { kind: 'url', url: 'https://user:pw@github.com/' }],
    ['cancel', {}],
    ['getRepo', undefined],
  ])('%s rejects %j without invoking', async (method, arg) => {
    const invoke = vi.fn();
    const api = createNecroampApi(invoke);
    const fn = (api.github as unknown as Record<string, Call>)[method] as Call;
    expect(await fn(arg)).toEqual(INVALID);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('never rejects with transport error text', async () => {
    const api = createNecroampApi(() => Promise.reject(new Error('ghp_secret C:\\path')));
    const result = await api.github.getState();
    expect(result).toEqual(INTERNAL);
    expect(JSON.stringify(result)).not.toMatch(/ghp_secret|path/);
  });

  it('maps a response carrying a token field to INTERNAL', async () => {
    const api = createNecroampApi(() =>
      Promise.resolve({
        ok: true,
        data: {
          auth: { status: 'signedOut' },
          rateLimit: { core: null, search: null, retryAt: null },
          online: true,
          token: 'ghu_leak',
        },
      }),
    );
    expect(await api.github.getState()).toEqual(INTERNAL);
  });

  it('delivers validated state events and drops invalid ones', () => {
    let push: ((payload: unknown) => void) | undefined;
    const subscribe: SubscribeChannel = (channel, listener) => {
      expect(channel).toBe(IPC_EVENT_CHANNELS.githubStateChanged);
      push = listener;
      return () => undefined;
    };
    const api = createNecroampApi(() => Promise.resolve(undefined), subscribe);
    const listener = vi.fn();
    api.github.onStateChanged(listener);
    push?.({ auth: { status: 'signedOut' }, token: 'x' });
    push?.('nope');
    expect(listener).not.toHaveBeenCalled();
    const state = {
      auth: { status: 'signedOut' },
      rateLimit: { core: null, search: null, retryAt: null },
      online: true,
    };
    push?.(state);
    expect(listener).toHaveBeenCalledWith(state);
  });
});
