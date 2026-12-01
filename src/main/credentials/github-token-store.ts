import { z } from 'zod';
import type {
  CredentialPersistence,
  GithubTokenStore,
  StoredGithubCredential,
} from '../github/auth/token-store';
import type { Logger } from '../logging/logger';

/**
 * `GithubTokenStore` over Electron `safeStorage` (ADR 0001, ADR 0012 item 5). The GitHub service
 * only sees the interface. This module is the only place that writes a token to disk, and it
 * writes ciphertext only.
 *
 * Fail-closed rules (ADR 0001):
 * - Persistence is `secure` only when async encryption is available and, on Linux, the selected
 *   backend is a real secret store (not `basic_text`, not `unknown`).
 * - Any detection error counts as `session-only`. Nothing is written in that case.
 * - There is no plaintext file, no `setUsePlainTextEncryption` and no opt-in weak fallback.
 */
export interface SafeStorageLike {
  isAsyncEncryptionAvailable(): Promise<boolean>;
  encryptStringAsync(plainText: string): Promise<Uint8Array>;
  decryptStringAsync(
    encrypted: Uint8Array,
  ): Promise<{ readonly result: string; readonly shouldReEncrypt: boolean }>;
  /** Linux only in Electron. Absent or `undefined` on Windows and macOS. */
  getSelectedStorageBackend?: () => string;
}

export interface CredentialFs {
  readFile(path: string): Promise<Uint8Array>;
  writeFile(path: string, data: Uint8Array): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  rm(path: string): Promise<void>;
}

export interface SafeStorageTokenStoreDeps {
  readonly safeStorage: SafeStorageLike;
  readonly fs: CredentialFs;
  /** Absolute path of the ciphertext file inside the app's user-data directory. */
  readonly filePath: string;
  readonly platform: string;
  readonly log: Logger;
}

/** Backends that give no real protection, or that cannot be classified yet. */
const WEAK_BACKENDS: ReadonlySet<string> = new Set(['basic_text', 'unknown']);
const MAX_BLOB_BYTES = 16 * 1024;

const credentialSchema = z.strictObject({
  // Same bound as the device-flow response and the auth service (2048): a longer token must not
  // be accepted at sign-in and then silently dropped at the next launch.
  token: z.string().min(1).max(2048),
  login: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9-_[\]]+$/),
  expiresAt: z.number().int().nonnegative().nullable(),
});

/** Pure policy: is the platform backend acceptable for token persistence? */
export function isBackendSecure(platform: string, backend: unknown): boolean {
  if (platform !== 'linux') return true;
  return typeof backend === 'string' && !WEAK_BACKENDS.has(backend);
}

export function createSafeStorageTokenStore(deps: SafeStorageTokenStoreDeps): GithubTokenStore {
  const { safeStorage, fs, filePath, platform, log } = deps;
  const tempPath = `${filePath}.tmp`;

  async function persistence(): Promise<CredentialPersistence> {
    try {
      if (!(await safeStorage.isAsyncEncryptionAvailable())) return 'session-only';
      const backend = safeStorage.getSelectedStorageBackend?.();
      return isBackendSecure(platform, backend) ? 'secure' : 'session-only';
    } catch {
      return 'session-only';
    }
  }

  async function remove(): Promise<void> {
    try {
      await fs.rm(filePath);
      await fs.rm(tempPath);
    } catch {
      log.warn('github.credential_remove_failed');
    }
  }

  async function writeBlob(credential: StoredGithubCredential): Promise<void> {
    const plain = JSON.stringify({
      token: credential.token,
      login: credential.login,
      expiresAt: credential.expiresAt,
    });
    const encrypted = await safeStorage.encryptStringAsync(plain);
    await fs.writeFile(tempPath, encrypted);
    await fs.rename(tempPath, filePath);
  }

  return {
    persistence,
    async read() {
      if ((await persistence()) !== 'secure') return null;
      let blob: Uint8Array;
      try {
        blob = await fs.readFile(filePath);
      } catch {
        return null; // Nothing stored.
      }
      try {
        if (blob.byteLength === 0 || blob.byteLength > MAX_BLOB_BYTES) throw new Error('size');
        const decrypted = await safeStorage.decryptStringAsync(blob);
        const credential = credentialSchema.parse(JSON.parse(decrypted.result));
        if (decrypted.shouldReEncrypt) {
          try {
            await writeBlob(credential);
          } catch {
            log.warn('github.credential_reencrypt_failed');
          }
        }
        return credential;
      } catch {
        // Undecryptable or malformed (key changed, corrupted file): drop it, sign in again.
        log.warn('github.credential_unreadable');
        await remove();
        return null;
      }
    },
    async write(credential) {
      if ((await persistence()) !== 'secure') {
        throw new Error('Secure credential storage is not available');
      }
      await writeBlob(credential);
    },
    clear: remove,
  };
}
