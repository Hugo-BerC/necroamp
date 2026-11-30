import { request as octokitRequest } from '@octokit/request';
import { GITHUB_LIMITS } from '@shared/github';
import { isRateLimitResponse, parseRetryAt } from '../rate-limit/rate-limit-state';
import {
  TransportError,
  type GuardedTransport,
  type TransportErrorCode,
} from '../transport/guarded-transport';
import { GITHUB_API_VERSION } from './endpoints';

export interface ApiGetOptions {
  readonly signal: AbortSignal;
  /** Bearer token from the auth holder. Never stored by the client. */
  readonly token?: string | undefined;
  readonly etag?: string | null | undefined;
  readonly maxBytes?: number;
}

export type ApiOutcome =
  | {
      readonly kind: 'ok';
      readonly data: unknown;
      readonly etag: string | null;
      readonly link: string | null;
    }
  | { readonly kind: 'notModified' }
  | {
      readonly kind: 'http';
      readonly status: number;
      readonly rateLimited: boolean;
      readonly retryAt: number | null;
      /** Upstream message, for classification in main only. Never forwarded or logged. */
      readonly upstreamMessage: string | null;
    }
  | { readonly kind: 'transport'; readonly code: TransportErrorCode }
  | { readonly kind: 'internal' };

/** Our client interface (ADR 0011). Swapping Octokit for plain fetch only touches this file. */
export interface GithubApiClient {
  get(url: string, options: ApiGetOptions): Promise<ApiOutcome>;
}

const silentLog = { debug() {}, info() {}, warn() {}, error() {} };

function header(headers: unknown, name: string): string | null {
  if (typeof headers !== 'object' || headers === null) return null;
  const value = (headers as Record<string, unknown>)[name];
  return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : null;
}

function readerOf(headers: unknown): { get(name: string): string | null } {
  return { get: (name: string) => header(headers, name) };
}

function upstreamMessage(data: unknown): string | null {
  if (typeof data === 'object' && data !== null && 'message' in data) {
    const { message } = data as { message: unknown };
    return typeof message === 'string' ? message.slice(0, 200) : null;
  }
  return null;
}

function findTransportError(error: unknown): TransportError | null {
  let current: unknown = error;
  for (let depth = 0; depth < 3 && current !== null && current !== undefined; depth += 1) {
    if (current instanceof TransportError) return current;
    current = typeof current === 'object' ? (current as { cause?: unknown }).cause : undefined;
  }
  return null;
}

/**
 * `GithubApiClient` over `@octokit/request` with the guarded transport as its `fetch` (ADR 0011
 * option B). No Octokit plugin, retry, throttling or pagination. Octokit's logger is silenced,
 * because its deprecation warning prints request URLs.
 */
export function createOctokitApiClient(deps: {
  readonly transport: GuardedTransport;
  readonly now: () => number;
}): GithubApiClient {
  const base = octokitRequest.defaults({
    headers: {
      accept: 'application/vnd.github+json',
      'user-agent': 'NecroAmp',
      'x-github-api-version': GITHUB_API_VERSION,
    },
  });

  return {
    async get(url, options) {
      const headers: Record<string, string> = {};
      if (options.token !== undefined) headers.authorization = `Bearer ${options.token}`;
      if (options.etag !== undefined && options.etag !== null)
        headers['if-none-match'] = options.etag;
      try {
        const response = await base(`GET ${url}`, {
          headers,
          request: {
            fetch: deps.transport.fetchWith({
              maxBytes: options.maxBytes ?? GITHUB_LIMITS.maxJsonBytes,
              timeoutMs: GITHUB_LIMITS.requestTimeoutMs,
            }),
            signal: options.signal,
            log: silentLog,
            redirect: 'manual',
          },
        });
        return {
          kind: 'ok',
          data: response.data,
          etag: header(response.headers, 'etag'),
          link: header(response.headers, 'link'),
        };
      } catch (error) {
        const transportError = findTransportError(error);
        if (transportError !== null) return { kind: 'transport', code: transportError.code };
        const status = (error as { status?: unknown }).status;
        const response = (error as { response?: { headers?: unknown; data?: unknown } }).response;
        if (typeof status === 'number' && response !== undefined) {
          if (status === 304) return { kind: 'notModified' };
          const reader = readerOf(response.headers);
          return {
            kind: 'http',
            status,
            rateLimited: isRateLimitResponse(status, reader),
            retryAt:
              parseRetryAt(status, reader, deps.now()) ??
              (isRateLimitResponse(status, reader)
                ? Number(header(response.headers, 'x-ratelimit-reset') ?? 0) * 1000 || null
                : null),
            upstreamMessage: upstreamMessage(response.data),
          };
        }
        if ((error as { name?: unknown }).name === 'AbortError') {
          return { kind: 'transport', code: 'CANCELLED' };
        }
        return { kind: 'internal' };
      }
    },
  };
}
