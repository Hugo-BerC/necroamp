import { GITHUB_LIMITS } from '@shared/github';
import { checkDestination } from './destinations';

/** Failure classes the transport can raise. Mapped to the public error union by `errors.ts`. */
export type TransportErrorCode =
  'BLOCKED_DESTINATION' | 'TIMEOUT' | 'CANCELLED' | 'OFFLINE' | 'TOO_LARGE';

/** Carries a code only. Never wraps the underlying exception message (it may contain a URL). */
export class TransportError extends Error {
  public readonly code: TransportErrorCode;
  public constructor(code: TransportErrorCode) {
    super(code);
    this.name = 'TransportError';
    this.code = code;
  }
}

export interface HttpRequestInit {
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body?: string;
  readonly redirect: 'manual';
  readonly signal: AbortSignal;
}

/** Injected network function. The production value is the global `fetch`; tests pass fakes. */
export type HttpFetch = (url: string, init: HttpRequestInit) => Promise<Response>;

export interface ResponseInfo {
  readonly status: number;
  readonly headers: Headers;
}

export interface GuardedTransportOptions {
  readonly fetch: HttpFetch;
  /** Called for every received response (also errors), before the body is read. */
  readonly onResponse?: (info: ResponseInfo) => void;
  /** Called when a request fails before any response arrives (offline, timeout). */
  readonly onNetworkFailure?: (code: TransportErrorCode) => void;
}

export interface CallLimits {
  readonly maxBytes: number;
  readonly timeoutMs: number;
}

/** Shape octokit's `request.fetch` hook accepts. */
export type GuardedFetch = (url: string, init?: GuardedFetchInit) => Promise<Response>;
export interface GuardedFetchInit {
  readonly method?: string;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly signal?: AbortSignal | null;
}

const NULL_BODY_STATUSES: ReadonlySet<number> = new Set([101, 204, 205, 304]);
const REDIRECT_STATUSES: ReadonlySet<number> = new Set([301, 302, 307, 308]);
const API_ORIGIN_HOST = 'api.github.com';

async function readCapped(response: Response, maxBytes: number): Promise<Uint8Array> {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel().catch(() => undefined);
    throw new TransportError('TOO_LARGE');
  }
  const reader = response.body?.getReader();
  if (reader === undefined) return new Uint8Array(0);
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new TransportError('TOO_LARGE');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/**
 * The only module in `src` that performs network I/O (ADR 0013 item 1). It checks the destination
 * allow-list, drops the `authorization` header for any host other than `api.github.com`, follows at
 * most one allow-listed redirect, applies a timeout and the caller's abort signal, and reads the
 * body with a hard size cap.
 */
export function createGuardedTransport(options: GuardedTransportOptions) {
  const { fetch: httpFetch, onResponse, onNetworkFailure } = options;

  async function send(
    rawUrl: string,
    init: GuardedFetchInit,
    limits: CallLimits,
  ): Promise<Response> {
    const method = (init.method ?? 'GET').toUpperCase();
    if (init.signal?.aborted === true) throw new TransportError('CANCELLED');

    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, limits.timeoutMs);
    const onCallerAbort = (): void => controller.abort();
    init.signal?.addEventListener('abort', onCallerAbort, { once: true });

    const classifyAbort = (): TransportError =>
      new TransportError(timedOut ? 'TIMEOUT' : 'CANCELLED');

    try {
      let currentUrl = rawUrl;
      let redirects = 0;
      for (;;) {
        const decision = checkDestination(currentUrl, method);
        if (!decision.allowed) throw new TransportError('BLOCKED_DESTINATION');
        const headers: Record<string, string> = {};
        for (const [name, value] of Object.entries(init.headers ?? {})) {
          if (name.toLowerCase() === 'authorization' && decision.url.hostname !== API_ORIGIN_HOST)
            continue;
          headers[name] = value;
        }
        const body = typeof init.body === 'string' ? init.body : undefined;
        let response: Response;
        try {
          response = await httpFetch(decision.url.href, {
            method,
            headers,
            ...(body === undefined ? {} : { body }),
            redirect: 'manual',
            signal: controller.signal,
          });
        } catch (error) {
          if (controller.signal.aborted) throw classifyAbort();
          if (error instanceof TransportError) throw error;
          throw new TransportError('OFFLINE');
        }
        onResponse?.({ status: response.status, headers: response.headers });

        if (REDIRECT_STATUSES.has(response.status)) {
          const location = response.headers.get('location');
          await response.body?.cancel().catch(() => undefined);
          if (location === null || redirects >= 1) throw new TransportError('BLOCKED_DESTINATION');
          redirects += 1;
          try {
            currentUrl = new URL(location, decision.url).href;
          } catch {
            throw new TransportError('BLOCKED_DESTINATION');
          }
          continue;
        }

        let bytes: Uint8Array;
        try {
          bytes = NULL_BODY_STATUSES.has(response.status)
            ? new Uint8Array(0)
            : await readCapped(response, limits.maxBytes);
        } catch (error) {
          if (controller.signal.aborted) throw classifyAbort();
          if (error instanceof TransportError) throw error;
          throw new TransportError('OFFLINE');
        }
        // A fresh Response holds only the capped bytes, so callers cannot read past the cap.
        // Copy into a plain ArrayBuffer so the BodyInit type is satisfied on every lib setting.
        const copy = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(copy).set(bytes);
        return new Response(NULL_BODY_STATUSES.has(response.status) ? null : copy, {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers,
        });
      }
    } catch (error) {
      if (error instanceof TransportError && error.code !== 'TOO_LARGE')
        onNetworkFailure?.(error.code);
      throw error;
    } finally {
      clearTimeout(timer);
      init.signal?.removeEventListener('abort', onCallerAbort);
    }
  }

  return {
    /** Returns a `fetch`-shaped function bound to per-call limits, for `@octokit/request`. */
    fetchWith(limits: CallLimits): GuardedFetch {
      return (url, init) => send(url, init ?? {}, limits);
    },
    /** Form-encoded POST for the device flow. Returns the capped, parsed JSON or throws. */
    async postForm(
      url: string,
      form: Readonly<Record<string, string>>,
      signal: AbortSignal,
    ): Promise<{ readonly status: number; readonly json: unknown }> {
      const response = await send(
        url,
        {
          method: 'POST',
          headers: {
            accept: 'application/json',
            'content-type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams(form).toString(),
          signal,
        },
        { maxBytes: 64 * 1024, timeoutMs: GITHUB_LIMITS.deviceFlowPollTimeoutMs },
      );
      let json: unknown;
      try {
        json = await response.json();
      } catch {
        json = undefined;
      }
      return { status: response.status, json };
    },
  };
}
export type GuardedTransport = ReturnType<typeof createGuardedTransport>;
