import { createGithubError, type GithubError } from '@shared/github';
import type { ApiOutcome } from './api/github-api-client';

/**
 * Maps a non-success API outcome to the public error union (ADR 0013 item 8). Messages are fixed;
 * upstream text never leaves main.
 */
export function toGithubError(
  outcome: Exclude<ApiOutcome, { kind: 'ok' } | { kind: 'notModified' }>,
  authenticated: boolean,
): GithubError {
  switch (outcome.kind) {
    case 'transport':
      return createGithubError(outcome.code);
    case 'internal':
      return createGithubError('UPSTREAM_INVALID');
    case 'http': {
      const { status } = outcome;
      if (outcome.rateLimited)
        return createGithubError('RATE_LIMITED', outcome.retryAt ?? undefined);
      if (status === 401)
        return createGithubError(authenticated ? 'AUTH_EXPIRED' : 'NOT_AUTHENTICATED');
      if (status === 403) return createGithubError('FORBIDDEN');
      if (status === 404 || status === 410) return createGithubError('NOT_FOUND');
      if (status === 409 || status === 415 || status === 422)
        return createGithubError('UNSUPPORTED');
      if (status >= 500) return createGithubError('UPSTREAM_ERROR');
      return createGithubError('UPSTREAM_INVALID');
    }
  }
}

/** Errors that may be answered with stale cached data instead of failing. */
export function allowsStale(error: GithubError): boolean {
  return (
    error.code === 'OFFLINE' ||
    error.code === 'TIMEOUT' ||
    error.code === 'RATE_LIMITED' ||
    error.code === 'UPSTREAM_ERROR'
  );
}
