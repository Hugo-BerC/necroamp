import type { HttpFetch, HttpRequestInit } from '../transport/guarded-transport';

export interface FakeReply {
  readonly status?: number;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string | undefined>>;
}

export interface RecordedCall {
  readonly url: string;
  readonly init: HttpRequestInit;
}

export type Route = (url: URL, init: HttpRequestInit) => FakeReply | Promise<FakeReply> | 'offline';

const DEFAULT_RATE_HEADERS = {
  'x-ratelimit-limit': '60',
  'x-ratelimit-remaining': '59',
  'x-ratelimit-reset': '2000000000',
  'x-ratelimit-resource': 'core',
};

/** Mocked HTTP: routes requests to synthetic replies, records calls, never touches the network. */
export function createFakeFetch(route: Route): { fetch: HttpFetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetch: HttpFetch = async (url, init) => {
    calls.push({ url, init });
    if (init.signal.aborted) throw new DOMException('aborted', 'AbortError');
    const reply = await route(new URL(url), init);
    if (reply === 'offline') throw new TypeError('network down');
    const status = reply.status ?? 200;
    const headers = new Headers({
      ...DEFAULT_RATE_HEADERS,
      ...(reply.body === undefined ? {} : { 'content-type': 'application/json; charset=utf-8' }),
      ...Object.fromEntries(
        Object.entries(reply.headers ?? {}).filter(
          (pair): pair is [string, string] => pair[1] !== undefined,
        ),
      ),
    });
    const body =
      reply.body === undefined || status === 304 || status === 204
        ? null
        : typeof reply.body === 'string'
          ? reply.body
          : JSON.stringify(reply.body);
    return new Response(body, { status, headers });
  };
  return { fetch, calls };
}

/** A fetch that never answers until aborted, to test timeouts and cancellation. */
export const hangingFetch: HttpFetch = (_url, init) =>
  new Promise((_resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), {
      once: true,
    });
  });
