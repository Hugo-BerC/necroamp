import type { HttpFetch, HttpRequestInit } from '../github/transport/guarded-transport';

/**
 * Network session for NecroGit (ADR 0013 option C, backlog AE-04).
 *
 * GitHub traffic runs through a dedicated, non-persistent session so that it shares no cookies,
 * cache or storage with the default session that hosts `app://` and `media://`. No web content
 * is ever loaded into this session: it is used through `session.fetch` only.
 */
export const GITHUB_NET_PARTITION = 'necrogit-net';

/** Structural subset of Electron's `Session` used here. */
export interface FetchSessionLike {
  fetch(input: string, init?: Record<string, unknown>): Promise<Response>;
}

/**
 * A partition name without the `persist:` prefix is an in-memory session. This guard keeps a
 * future edit from making the credential-bearing session persistent.
 */
export function isEphemeralPartition(partition: string): boolean {
  return partition.length > 0 && !partition.startsWith('persist:');
}

/** Adapts a session to the guarded transport's `HttpFetch`. Cookies are never sent or stored. */
export function createSessionFetch(session: FetchSessionLike): HttpFetch {
  return (url: string, init: HttpRequestInit) =>
    session.fetch(url, {
      method: init.method,
      headers: init.headers,
      ...(init.body === undefined ? {} : { body: init.body }),
      redirect: init.redirect,
      signal: init.signal,
      credentials: 'omit',
      bypassCustomProtocolHandlers: true,
    });
}
