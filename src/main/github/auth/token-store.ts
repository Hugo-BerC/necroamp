/**
 * Credential persistence contract for NecroGit (ADR 0012 item 5, ADR 0001). desktop-engineer
 * implements it in `src/main/credentials/**` over Electron `safeStorage`. The GitHub service only
 * sees this interface, so it cannot write a token anywhere else.
 */
export interface StoredGithubCredential {
  readonly token: string;
  readonly login: string;
  /** Epoch milliseconds, or `null` when the token does not expire. */
  readonly expiresAt: number | null;
}

export type CredentialPersistence = 'secure' | 'session-only';

export interface GithubTokenStore {
  /**
   * `secure` only when encryption is available and a real OS backend is selected (ADR 0001). Any
   * detection error must resolve to `session-only` (fail closed).
   */
  persistence(): Promise<CredentialPersistence>;
  /** Returns `null` when nothing is stored or the blob cannot be decrypted. */
  read(): Promise<StoredGithubCredential | null>;
  /** Called only after `persistence()` returned `secure`. */
  write(credential: StoredGithubCredential): Promise<void>;
  clear(): Promise<void>;
}

/** Session-only store: keeps nothing. Used when no secure store is wired, and in tests. */
export function createSessionOnlyTokenStore(): GithubTokenStore {
  return {
    persistence: () => Promise.resolve('session-only'),
    read: () => Promise.resolve(null),
    write: () => Promise.resolve(),
    clear: () => Promise.resolve(),
  };
}

/** In-memory "secure" store for tests only. It never touches disk. */
export function createMemoryTokenStore(
  persistence: CredentialPersistence = 'secure',
): GithubTokenStore & { readonly stored: () => StoredGithubCredential | null } {
  let value: StoredGithubCredential | null = null;
  return {
    persistence: () => Promise.resolve(persistence),
    read: () => Promise.resolve(value),
    write: (credential) => {
      value = credential;
      return Promise.resolve();
    },
    clear: () => {
      value = null;
      return Promise.resolve();
    },
    stored: () => value,
  };
}
