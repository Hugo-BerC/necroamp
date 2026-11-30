import { describe, expect, it, vi } from 'vitest';
import { IPC_CHANNELS } from '@shared/ipc';
import { createFakeFetch } from '../github/__fixtures__/fake-fetch';
import { FAKE_TOKEN, repoFixture, rootDirFixture } from '../github/__fixtures__/fake-fetch-data';
import { createGithubService } from '../github/github-service';
import type { SenderEventLike } from '../security/sender-validation';
import { registerGithubHandlers } from './github-handlers';
import type { IpcMainLike } from './register-handler';

const EVENT = { senderFrame: null, sender: {} } as unknown as SenderEventLike;
const REQUEST_ID = '00000000-0000-4000-8000-000000000001';

function setup(trusted = true) {
  const handlers = new Map<string, (e: SenderEventLike, ...a: unknown[]) => Promise<unknown>>();
  const ipcMain: IpcMainLike = {
    handle: (channel, listener) => void handlers.set(channel, listener),
    removeHandler: vi.fn(),
  };
  const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const fake = createFakeFetch((url) =>
    url.pathname.endsWith('/contents')
      ? { body: rootDirFixture }
      : { body: repoFixture, headers: { etag: '"x"' } },
  );
  const github = createGithubService({ fetch: fake.fetch, clientId: null });
  const openLink = vi.fn(() => Promise.resolve(true));
  const dispose = registerGithubHandlers({
    ipcMain,
    github,
    openLink,
    isTrustedSender: () => trusted,
    log,
  });
  const invoke = (channel: string, ...args: unknown[]) => {
    const handler = handlers.get(channel);
    if (handler === undefined) throw new Error(`no handler for ${channel}`);
    return handler(EVENT, ...args);
  };
  return { handlers, ipcMain, invoke, fake, log, openLink, dispose };
}

describe('github handlers', () => {
  it('registers every github invoke channel', () => {
    const { handlers } = setup();
    const githubChannels = Object.values(IPC_CHANNELS).filter((c) => c.startsWith('github:'));
    expect([...handlers.keys()].sort()).toEqual([...githubChannels].sort());
  });

  it('removes all handlers on dispose', () => {
    const { ipcMain, dispose, handlers } = setup();
    dispose();
    expect(ipcMain.removeHandler).toHaveBeenCalledTimes(handlers.size);
  });

  it('returns state without any token or client ID', async () => {
    const { invoke } = setup();
    const result = await invoke(IPC_CHANNELS.githubGetState);
    expect(result).toEqual({
      ok: true,
      data: {
        auth: { status: 'unavailable', reason: 'NOT_CONFIGURED' },
        rateLimit: { core: null, search: null, retryAt: null },
        online: true,
      },
    });
  });

  it('serves a repository and a directory listing through strict schemas', async () => {
    const { invoke } = setup();
    const repo = await invoke(IPC_CHANNELS.githubGetRepo, {
      requestId: REQUEST_ID,
      owner: 'necro-test',
      repo: 'spectral-amp',
    });
    expect(repo).toMatchObject({
      ok: true,
      data: { ok: true, data: { repo: { name: 'spectral-amp' } } },
    });
    const dir = await invoke(IPC_CHANNELS.githubListDir, {
      requestId: REQUEST_ID,
      owner: 'necro-test',
      repo: 'spectral-amp',
      ref: 'main',
      path: '',
    });
    expect(dir).toMatchObject({ ok: true, data: { ok: true, data: { empty: false } } });
  });

  it('rejects traversal, URLs instead of parts, extra fields and untrusted senders', async () => {
    const { invoke, fake } = setup();
    const base = { requestId: REQUEST_ID, owner: 'necro-test', repo: 'spectral-amp', ref: 'main' };
    for (const payload of [
      { ...base, path: '../../etc' },
      { ...base, path: '/abs' },
      { ...base, path: 'a', url: 'https://evil.example' },
      { ...base, path: 'a', token: FAKE_TOKEN },
      { ...base, owner: 'https://evil.example', path: 'a' },
    ]) {
      expect(await invoke(IPC_CHANNELS.githubGetFile, payload)).toMatchObject({
        ok: false,
        error: { code: 'INVALID_PAYLOAD' },
      });
    }
    expect(fake.calls).toHaveLength(0);
    const untrusted = setup(false);
    expect(await untrusted.invoke(IPC_CHANNELS.githubGetState)).toMatchObject({
      ok: false,
      error: { code: 'INVALID_SENDER' },
    });
  });

  it('opens validated external targets through the injected wrapper only', async () => {
    const { invoke, openLink } = setup();
    expect(
      await invoke(IPC_CHANNELS.githubOpenExternal, {
        kind: 'run',
        owner: 'necro-test',
        repo: 'spectral-amp',
        runId: 5,
      }),
    ).toEqual({ ok: true, data: { ok: true, data: { opened: true } } });
    expect(openLink).toHaveBeenCalledWith({
      url: 'https://github.com/necro-test/spectral-amp/actions/runs/5',
      isGithubHost: true,
    });
    expect(
      await invoke(IPC_CHANNELS.githubOpenExternal, { kind: 'url', url: 'javascript:alert(1)' }),
    ).toMatchObject({ ok: false, error: { code: 'INVALID_PAYLOAD' } });
    expect(
      await invoke(IPC_CHANNELS.githubOpenExternal, {
        kind: 'url',
        url: 'https://example.org:8443/',
      }),
    ).toMatchObject({ ok: true, data: { ok: false, error: { code: 'BLOCKED_DESTINATION' } } });
    expect(openLink).toHaveBeenCalledTimes(1);
  });

  it('answers auth calls without a client ID', async () => {
    const { invoke } = setup();
    expect(await invoke(IPC_CHANNELS.githubAuthStart)).toMatchObject({
      ok: true,
      data: { ok: false, error: { code: 'NOT_CONFIGURED' } },
    });
    expect(await invoke(IPC_CHANNELS.githubAuthCancel)).toEqual({ ok: true, data: { ok: true } });
    expect(await invoke(IPC_CHANNELS.githubSignOut)).toEqual({ ok: true, data: { ok: true } });
    expect(await invoke(IPC_CHANNELS.githubCancel, { requestId: REQUEST_ID })).toEqual({
      ok: true,
      data: { cancelled: false },
    });
  });

  it('never logs payload content', async () => {
    const { invoke, log } = setup();
    await invoke(IPC_CHANNELS.githubOpenExternal, {
      kind: 'url',
      url: 'https://example.org:8443/secret',
    });
    const logged = JSON.stringify([log.info.mock.calls, log.warn.mock.calls, log.error.mock.calls]);
    expect(logged).not.toContain('secret');
    expect(logged).not.toContain('example.org');
  });
});
