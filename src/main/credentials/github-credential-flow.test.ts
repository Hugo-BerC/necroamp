import { describe, expect, it, vi } from 'vitest';
import { IPC_CHANNELS } from '@shared/ipc';
import { createFakeFetch } from '../github/__fixtures__/fake-fetch';
import {
  FAKE_CLIENT_ID,
  FAKE_TOKEN,
  deviceCodeFixture,
  repoFixture,
} from '../github/__fixtures__/fake-fetch-data';
import { createGithubService } from '../github/github-service';
import { registerGithubHandlers } from '../ipc/github-handlers';
import type { IpcMainLike } from '../ipc/register-handler';
import type { SenderEventLike } from '../security/sender-validation';
import {
  createSafeStorageTokenStore,
  type CredentialFs,
  type SafeStorageLike,
} from './github-token-store';

/**
 * Mocked device flow and mocked secure storage only. This exercises the wiring between the
 * service, the safeStorage-backed store and the IPC handlers. It is not real GitHub sign-in.
 */
const FILE = '/user-data/github-credential.bin';
const EVENT = { senderFrame: null, sender: {} } as unknown as SenderEventLike;

function harness(platform: string, backend?: string) {
  const files = new Map<string, Uint8Array>();
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const safeStorage: SafeStorageLike = {
    isAsyncEncryptionAvailable: () => Promise.resolve(true),
    encryptStringAsync: (plain) => Promise.resolve(enc.encode(`ENC:${btoa(plain)}`)),
    decryptStringAsync: (blob) =>
      Promise.resolve({ result: atob(dec.decode(blob).slice(4)), shouldReEncrypt: false }),
    ...(backend === undefined ? {} : { getSelectedStorageBackend: () => backend }),
  };
  const fs: CredentialFs = {
    readFile: (p) => {
      const data = files.get(p);
      return data === undefined ? Promise.reject(new Error('ENOENT')) : Promise.resolve(data);
    },
    writeFile: (p, data) => {
      files.set(p, data);
      return Promise.resolve();
    },
    rename: (from, to) => {
      const data = files.get(from);
      if (data !== undefined) files.set(to, data);
      files.delete(from);
      return Promise.resolve();
    },
    rm: (p) => {
      files.delete(p);
      return Promise.resolve();
    },
  };
  const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const fake = createFakeFetch((url) => {
    if (url.pathname === '/login/device/code') return { body: deviceCodeFixture };
    if (url.pathname === '/login/oauth/access_token') {
      return { body: { access_token: FAKE_TOKEN, token_type: 'bearer', scope: '' } };
    }
    if (url.pathname === '/user') return { body: { login: 'necro-tester', id: 1 } };
    return { body: repoFixture };
  });
  const makeService = () => {
    const clock = { now: 1_000_000 };
    return createGithubService({
      fetch: fake.fetch,
      clientId: FAKE_CLIENT_ID,
      tokenStore: createSafeStorageTokenStore({ safeStorage, fs, filePath: FILE, platform, log }),
      now: () => clock.now,
      sleep: (ms) => {
        clock.now += ms;
        return Promise.resolve();
      },
    });
  };
  return { files, makeService, log, dec };
}

async function settle(): Promise<void> {
  for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('credential persistence through the service', () => {
  it('persists ciphertext, restores after a restart and removes it on sign-out', async () => {
    const { files, makeService, dec } = harness('win32');
    const first = makeService();
    await first.authStart();
    await settle();
    expect(first.getState().auth).toMatchObject({ status: 'signedIn', persistence: 'secure' });
    const blob = files.get(FILE);
    expect(blob).toBeDefined();
    expect(dec.decode(blob)).not.toContain(FAKE_TOKEN);

    const second = makeService();
    await second.restore();
    expect(second.getState().auth).toMatchObject({ status: 'signedIn', login: 'necro-tester' });

    await second.signOut();
    expect(files.size).toBe(0);
    expect(second.getState().auth).toEqual({ status: 'signedOut' });
    const third = makeService();
    await third.restore();
    expect(third.getState().auth).toEqual({ status: 'signedOut' });
  });

  it('fails closed on Linux with basic_text: signed in for the session, nothing on disk', async () => {
    const { files, makeService } = harness('linux', 'basic_text');
    const service = makeService();
    await service.authStart();
    await settle();
    expect(service.getState().auth).toMatchObject({
      status: 'signedIn',
      persistence: 'session-only',
    });
    expect(files.size).toBe(0);
    const next = makeService();
    await next.restore();
    expect(next.getState().auth).toEqual({ status: 'signedOut' });
  });

  it('never exposes the token through state, IPC responses or logs', async () => {
    const { makeService, log } = harness('win32');
    const service = makeService();
    const handlers = new Map<string, (e: SenderEventLike, ...a: unknown[]) => Promise<unknown>>();
    const ipcMain: IpcMainLike = {
      handle: (channel, listener) => void handlers.set(channel, listener),
      removeHandler: vi.fn(),
    };
    registerGithubHandlers({
      ipcMain,
      github: service,
      openLink: () => Promise.resolve(true),
      isTrustedSender: () => true,
      log,
    });
    const call = (channel: string, ...args: unknown[]) =>
      (handlers.get(channel) as NonNullable<ReturnType<typeof handlers.get>>)(EVENT, ...args);
    const transcript: unknown[] = [];
    transcript.push(await call(IPC_CHANNELS.githubAuthStart));
    await settle();
    transcript.push(await call(IPC_CHANNELS.githubGetState));
    transcript.push(
      await call(IPC_CHANNELS.githubGetRepo, {
        requestId: '00000000-0000-4000-8000-000000000001',
        owner: 'necro-test',
        repo: 'spectral-amp',
      }),
    );
    transcript.push(await call(IPC_CHANNELS.githubSignOut));
    transcript.push(log.info.mock.calls, log.warn.mock.calls, log.error.mock.calls);
    const text = JSON.stringify(transcript);
    expect(text).not.toContain(FAKE_TOKEN);
    expect(text).not.toContain(FAKE_CLIENT_ID);
    expect(text).not.toContain(deviceCodeFixture.device_code);
  });

  it('rejects an untrusted sender before the service is reached', async () => {
    const { makeService, log } = harness('win32');
    const service = makeService();
    const authStart = vi.spyOn(service, 'authStart');
    const handlers = new Map<string, (e: SenderEventLike, ...a: unknown[]) => Promise<unknown>>();
    registerGithubHandlers({
      ipcMain: { handle: (c, l) => void handlers.set(c, l), removeHandler: vi.fn() },
      github: service,
      openLink: () => Promise.resolve(true),
      isTrustedSender: () => false,
      log,
    });
    const handler = handlers.get(IPC_CHANNELS.githubAuthStart);
    const result = await (handler as NonNullable<typeof handler>)(EVENT);
    expect(result).toMatchObject({ ok: false, error: { code: 'INVALID_SENDER' } });
    expect(authStart).not.toHaveBeenCalled();
  });
});
