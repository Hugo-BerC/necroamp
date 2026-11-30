/**
 * Destination allow-list (ADR 0013 item 2). Pure and total: it never throws and returns a decision
 * for any input. Only `https:` on the default port, without userinfo, to exactly these targets:
 *
 * - `api.github.com`, GET only, on the REST path prefixes NecroGit uses.
 * - `github.com`, POST only, on the two device-flow paths (no query string).
 */
export const API_HOST = 'api.github.com';
export const LOGIN_HOST = 'github.com';

export const API_PATH_PREFIXES: readonly string[] = [
  '/repos/',
  '/repositories/',
  '/search/repositories',
  '/user/installations',
  '/user',
];
export const LOGIN_PATHS: readonly string[] = ['/login/device/code', '/login/oauth/access_token'];

export type DestinationKind = 'api' | 'login';
export type DestinationDecision =
  | { readonly allowed: true; readonly url: URL; readonly kind: DestinationKind }
  | { readonly allowed: false };

const DENIED: DestinationDecision = { allowed: false };

function apiPathAllowed(pathname: string): boolean {
  return API_PATH_PREFIXES.some((prefix) =>
    prefix.endsWith('/')
      ? pathname.startsWith(prefix) && pathname.length > prefix.length
      : pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function checkDestination(input: unknown, method: unknown): DestinationDecision {
  if (typeof input !== 'string' || typeof method !== 'string') return DENIED;
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return DENIED;
  }
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '' || url.port !== '') {
    return DENIED;
  }
  if (url.hostname === API_HOST) {
    if (method !== 'GET' || !apiPathAllowed(url.pathname)) return DENIED;
    return { allowed: true, url, kind: 'api' };
  }
  if (url.hostname === LOGIN_HOST) {
    if (method !== 'POST' || url.search !== '' || url.hash !== '') return DENIED;
    if (!LOGIN_PATHS.includes(url.pathname)) return DENIED;
    return { allowed: true, url, kind: 'login' };
  }
  return DENIED;
}
