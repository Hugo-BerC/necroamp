import { describe, expect, it, vi } from 'vitest';
import {
  createSafeStorageTokenStore,
  isBackendSecure,
  type CredentialFs,
  type SafeStorageLike,
} from './github-token-store';

const FILE = '/user-data/github-credential.bin';
const CREDENTIAL = { token: 'tok-secret-123', login: 'octocat', expiresAt: 1_900_000_000_000 };
const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };

function setup(
  options: {
    platform?: string;
    available?: boolean | 'throw';
    backend?: string | undefined;
    reEncrypt?: boolean;
  } = {},
) {
  const files = new Map<string, Uint8Array>();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const safeStorage: SafeStorageLike = {
    isAsyncEncryptionAvailable: () =>
      options.available === 'throw'
        ? Promise.reject(new Error('boom'))
        : Promise.resolve(options.available ?? true),
    // Fake "encryption": reversible and visibly not the plain text.
    encryptStringAsync: (plain) => Promise.resolve(encoder.encode(`ENC:${btoa(plain)}`)),
    decryptStringAsync: (blob) => {
      const text = decoder.decode(blob);
      if (!text.startsWith('ENC:')) return Promise.reject(new Error('bad'));
      return Promise.resolve({
        result: atob(text.slice(4)),
        shouldReEncrypt: options.reEncrypt ?? false,
      });
    },
    ...('backend' in options ? { getSelectedStorageBackend: () => options.backend as string } : {}),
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
  const store = createSafeStorageTokenStore({
    safeStorage,
    fs,
    filePath: FILE,
    platform: options.platform ?? 'win32',
    log,
  });
  return { store, files, decoder };
}

describe('isBackendSecure', () => {
  it('accepts any backend off Linux', () => {
    expect(isBackendSecure('win32', undefined)).toBe(true);
    expect(isBackendSecure('darwin', undefined)).toBe(true);
  });
  it.each(['basic_text', 'unknown', undefined, 42])('rejects %s on Linux', (backend) => {
    expect(isBackendSecure('linux', backend)).toBe(false);
  });
  it.each(['gnome_libsecret', 'kwallet', 'kwallet5', 'kwallet6'])('accepts %s on Linux', (b) => {
    expect(isBackendSecure('linux', b)).toBe(true);
  });
});

describe('createSafeStorageTokenStore persistence', () => {
  it('is secure on Windows when encryption is available', async () => {
    expect(await setup().store.persistence()).toBe('secure');
  });
  it('is session-only when encryption is unavailable', async () => {
    expect(await setup({ available: false }).store.persistence()).toBe('session-only');
  });
  it('is session-only when detection throws', async () => {
    expect(await setup({ available: 'throw' }).store.persistence()).toBe('session-only');
  });
  it('is session-only on Linux with the basic_text backend', async () => {
    const { store } = setup({ platform: 'linux', backend: 'basic_text' });
    expect(await store.persistence()).toBe('session-only');
  });
  it('is session-only on Linux when the backend is unknown or missing', async () => {
    expect(await setup({ platform: 'linux', backend: 'unknown' }).store.persistence()).toBe(
      'session-only',
    );
    expect(await setup({ platform: 'linux' }).store.persistence()).toBe('session-only');
  });
  it('is secure on Linux with libsecret', async () => {
    const { store } = setup({ platform: 'linux', backend: 'gnome_libsecret' });
    expect(await store.persistence()).toBe('secure');
  });
});

describe('createSafeStorageTokenStore storage', () => {
  it('round-trips a credential and never writes plain text', async () => {
    const { store, files, decoder } = setup();
    await store.write(CREDENTIAL);
    const blob = files.get(FILE);
    expect(blob).toBeDefined();
    expect(decoder.decode(blob)).not.toContain(CREDENTIAL.token);
    expect(await store.read()).toEqual(CREDENTIAL);
    expect(files.has(`${FILE}.tmp`)).toBe(false);
  });

  it('round-trips a long token up to the sign-in bound and rejects longer ones', async () => {
    const { store } = setup();
    const long = { ...CREDENTIAL, token: 'ghu_'.padEnd(2048, 'x') };
    await store.write(long);
    expect(await store.read()).toEqual(long);
    await store.write({ ...CREDENTIAL, token: 'ghu_'.padEnd(2049, 'x') });
    expect(await store.read()).toBeNull();
  });
  it('refuses to write and writes nothing when storage is not secure', async () => {
    const { store, files } = setup({ platform: 'linux', backend: 'basic_text' });
    await expect(store.write(CREDENTIAL)).rejects.toThrow();
    expect(files.size).toBe(0);
  });

  it('does not read a stored file when storage is not secure', async () => {
    const { store, files } = setup({ available: false });
    files.set(FILE, new Uint8Array([1, 2, 3]));
    expect(await store.read()).toBeNull();
  });

  it('returns null when nothing is stored', async () => {
    expect(await setup().store.read()).toBeNull();
  });

  it('drops an undecryptable file and returns null', async () => {
    const { store, files } = setup();
    files.set(FILE, new TextEncoder().encode('garbage'));
    expect(await store.read()).toBeNull();
    expect(files.has(FILE)).toBe(false);
  });

  it('drops a blob whose content fails schema validation', async () => {
    const { store, files } = setup();
    files.set(FILE, new TextEncoder().encode(`ENC:${btoa(JSON.stringify({ token: '' }))}`));
    expect(await store.read()).toBeNull();
    expect(files.has(FILE)).toBe(false);
  });

  it('drops an oversized blob without decrypting it', async () => {
    const { store, files } = setup();
    files.set(FILE, new Uint8Array(20_000));
    expect(await store.read()).toBeNull();
    expect(files.has(FILE)).toBe(false);
  });

  it('re-encrypts when the platform asks for it', async () => {
    const { store, files } = setup({ reEncrypt: true });
    await store.write(CREDENTIAL);
    const before = files.get(FILE);
    expect(await store.read()).toEqual(CREDENTIAL);
    expect(files.get(FILE)).toEqual(before);
  });

  it('clear removes the file even when storage is not secure', async () => {
    const { store, files } = setup({ available: false });
    files.set(FILE, new Uint8Array([1]));
    await store.clear();
    expect(files.size).toBe(0);
  });

  it('never logs the token', async () => {
    const { store, files } = setup();
    await store.write(CREDENTIAL);
    files.set(FILE, new TextEncoder().encode('garbage'));
    await store.read();
    expect(JSON.stringify([log.info.mock.calls, log.warn.mock.calls])).not.toContain('tok-secret');
  });
});
