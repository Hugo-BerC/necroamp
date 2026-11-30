import {
  createGithubError,
  type AuthFailure,
  type AuthState,
  type DevicePrompt,
  type GithubOutcome,
} from '@shared/github';
import type { GuardedTransport } from '../transport/guarded-transport';
import { defaultSleep, pollForToken, requestDeviceCode, type Sleep } from './device-flow';
import type {
  CredentialPersistence,
  GithubTokenStore,
  StoredGithubCredential,
} from './token-store';

export const ANON_PARTITION = 'anon';

export interface AuthServiceDeps {
  readonly transport: GuardedTransport;
  /** `null` when no GitHub App client ID is configured: sign-in is unavailable. */
  readonly clientId: string | null;
  readonly store: GithubTokenStore;
  readonly now: () => number;
  readonly sleep?: Sleep;
  /** Resolves the account login for a fresh token (`GET /user`), or `null` on failure. */
  readonly fetchLogin: (token: string, signal: AbortSignal) => Promise<string | null>;
  /** Called after every visible state change. */
  readonly onChange: () => void;
  /** Called when an identity's data must be dropped (sign-out, expiry). */
  readonly onIdentityCleared: (partition: string) => void;
}

const LOGIN_PATTERN = /^[A-Za-z0-9-_[\]]{1,64}$/;

function isStoredCredential(value: unknown): value is StoredGithubCredential {
  if (typeof value !== 'object' || value === null) return false;
  const { token, login, expiresAt } = value as Record<string, unknown>;
  return (
    typeof token === 'string' &&
    token.length > 0 &&
    token.length <= 2048 &&
    typeof login === 'string' &&
    LOGIN_PATTERN.test(login) &&
    (expiresAt === null || (typeof expiresAt === 'number' && Number.isFinite(expiresAt)))
  );
}

/**
 * Optional GitHub sign-in (ADR 0012). The token lives only in a private field of this object and
 * in the injected store. It is never part of `AuthState`, an error, a log line or IPC.
 */
export class AuthService {
  #token: string | null = null;
  #expiresAt: number | null = null;
  #login: string | null = null;
  #flow: AbortController | null = null;
  #state: AuthState;
  readonly #deps: AuthServiceDeps;
  readonly #sleep: Sleep;

  public constructor(deps: AuthServiceDeps) {
    this.#deps = deps;
    this.#sleep = deps.sleep ?? defaultSleep;
    this.#state =
      deps.clientId === null
        ? { status: 'unavailable', reason: 'NOT_CONFIGURED' }
        : { status: 'signedOut' };
  }

  public getState(): AuthState {
    return this.#state;
  }

  /** Cache partition of the current identity. */
  public partition(): string {
    return this.#token !== null && this.#login !== null ? `user:${this.#login}` : ANON_PARTITION;
  }

  public isAuthenticated(): boolean {
    return this.#token !== null;
  }

  /** Returns the token for one request, or `undefined`. Expires the session when past its time. */
  public tokenForRequest(): string | undefined {
    if (this.#token === null) return undefined;
    if (this.#expiresAt !== null && this.#deps.now() >= this.#expiresAt) {
      void this.markExpired();
      return undefined;
    }
    return this.#token;
  }

  /** Loads a stored credential on startup. No network call: validity is learned on first use. */
  public async restore(): Promise<void> {
    if (this.#deps.clientId === null) return;
    let persistence: CredentialPersistence = 'session-only';
    try {
      persistence = await this.#deps.store.persistence();
    } catch {
      persistence = 'session-only';
    }
    if (persistence !== 'secure') return;
    let stored: unknown = null;
    try {
      stored = await this.#deps.store.read();
    } catch {
      stored = null;
    }
    if (!isStoredCredential(stored)) return;
    if (stored.expiresAt !== null && this.#deps.now() >= stored.expiresAt) {
      await this.#clearStore();
      this.#setState({ status: 'expired' });
      return;
    }
    this.#token = stored.token;
    this.#login = stored.login;
    this.#expiresAt = stored.expiresAt;
    this.#setState({ status: 'signedIn', login: stored.login, persistence: 'secure' });
  }

  /** Starts the device flow. At most one flow runs; a new start cancels the previous one. */
  public async start(): Promise<GithubOutcome<DevicePrompt>> {
    const { clientId } = this.#deps;
    if (clientId === null) return { ok: false, error: createGithubError('NOT_CONFIGURED') };
    this.cancel();
    const controller = new AbortController();
    this.#flow = controller;
    const code = await requestDeviceCode({
      transport: this.#deps.transport,
      clientId,
      now: this.#deps.now,
      signal: controller.signal,
    });
    if (this.#flow !== controller) return { ok: false, error: createGithubError('CANCELLED') };
    if (!code.ok) {
      this.#flow = null;
      const error =
        code.reason === 'network'
          ? 'OFFLINE'
          : code.reason === 'cancelled'
            ? 'CANCELLED'
            : 'UPSTREAM_ERROR';
      return { ok: false, error: createGithubError(error) };
    }
    const { prompt, deviceCode } = code.value;
    this.#setState({ status: 'pending', prompt });
    void this.#poll(controller, clientId, deviceCode, prompt);
    return { ok: true, data: prompt };
  }

  async #poll(
    controller: AbortController,
    clientId: string,
    deviceCode: string,
    prompt: DevicePrompt,
  ): Promise<void> {
    const result = await pollForToken({
      transport: this.#deps.transport,
      clientId,
      deviceCode,
      intervalSeconds: prompt.intervalSeconds,
      expiresAt: prompt.expiresAt,
      now: this.#deps.now,
      sleep: this.#sleep,
      signal: controller.signal,
    });
    if (this.#flow !== controller) return;
    if (result.kind !== 'token') {
      this.#flow = null;
      this.#fail(result.kind);
      return;
    }
    let login: string | null = null;
    try {
      login = await this.#deps.fetchLogin(result.token, controller.signal);
    } catch {
      login = null;
    }
    if (this.#flow !== controller) return;
    this.#flow = null;
    if (login === null || !LOGIN_PATTERN.test(login)) {
      this.#fail('failed');
      return;
    }
    await this.#signIn({ token: result.token, login, expiresAt: result.expiresAt });
  }

  async #signIn(credential: StoredGithubCredential): Promise<void> {
    let persistence: CredentialPersistence = 'session-only';
    try {
      persistence = await this.#deps.store.persistence();
      if (persistence === 'secure') await this.#deps.store.write(credential);
    } catch {
      // Fail closed (ADR 0001): a store failure keeps the token in memory for this session only.
      persistence = 'session-only';
    }
    this.#token = credential.token;
    this.#login = credential.login;
    this.#expiresAt = credential.expiresAt;
    this.#setState({ status: 'signedIn', login: credential.login, persistence });
  }

  #fail(reason: AuthFailure): void {
    this.#setState({ status: 'signedOut', lastFailure: reason });
  }

  /** Cancels a pending device flow. */
  public cancel(): boolean {
    const flow = this.#flow;
    if (flow === null) return false;
    this.#flow = null;
    flow.abort();
    if (this.#state.status === 'pending') this.#fail('cancelled');
    return true;
  }

  /** Clears memory and the stored credential and returns to `signedOut`. */
  public async signOut(): Promise<void> {
    this.cancel();
    const partition = this.partition();
    this.#forget();
    await this.#clearStore();
    if (partition !== ANON_PARTITION) this.#deps.onIdentityCleared(partition);
    if (this.#deps.clientId !== null) this.#setState({ status: 'signedOut' });
  }

  /** Called on a 401 for an authenticated call, or when the expiry time passed. */
  public async markExpired(): Promise<void> {
    if (this.#token === null) return;
    const partition = this.partition();
    this.#forget();
    this.#deps.onIdentityCleared(partition);
    this.#setState({ status: 'expired' });
    await this.#clearStore();
  }

  public dispose(): void {
    this.cancel();
  }

  #forget(): void {
    this.#token = null;
    this.#login = null;
    this.#expiresAt = null;
  }

  async #clearStore(): Promise<void> {
    try {
      await this.#deps.store.clear();
    } catch {
      // Nothing else can be done here; the in-memory token is already gone.
    }
  }

  #setState(next: AuthState): void {
    this.#state = next;
    this.#deps.onChange();
  }
}
