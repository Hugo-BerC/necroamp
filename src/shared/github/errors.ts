import { z } from 'zod';

/**
 * Errors that cross IPC for GitHub operations. `INVALID_SENDER`, `INVALID_PAYLOAD` and `INTERNAL`
 * stay in the shared IPC error of `registerHandler` and are not repeated here.
 * `NOT_CONFIGURED` and `UPSTREAM_ERROR` extend the list of ADR 0013 item 8 (proposed additions).
 */
export const GITHUB_ERROR_CODES = [
  'NOT_AUTHENTICATED',
  'AUTH_EXPIRED',
  'NOT_CONFIGURED',
  'NOT_FOUND',
  'FORBIDDEN',
  'RATE_LIMITED',
  'OFFLINE',
  'TIMEOUT',
  'CANCELLED',
  'TOO_LARGE',
  'UNSUPPORTED',
  'BLOCKED_DESTINATION',
  'BUSY',
  'UPSTREAM_INVALID',
  'UPSTREAM_ERROR',
] as const;

export const githubErrorCodeSchema = z.enum(GITHUB_ERROR_CODES);
export type GithubErrorCode = z.infer<typeof githubErrorCodeSchema>;

/** Fixed messages. Never built from upstream text, URLs, tokens or exceptions. */
export const GITHUB_ERROR_MESSAGES: Readonly<Record<GithubErrorCode, string>> = Object.freeze({
  NOT_AUTHENTICATED: 'Sign in to GitHub to use this feature.',
  AUTH_EXPIRED: 'The GitHub authorization expired. Sign in again.',
  NOT_CONFIGURED: 'GitHub sign-in is not configured in this build.',
  NOT_FOUND: 'GitHub could not find this item, or it is not public.',
  FORBIDDEN: 'GitHub denied access to this item.',
  RATE_LIMITED: 'The GitHub rate limit was reached. Try again later.',
  OFFLINE: 'GitHub cannot be reached. Check the network connection.',
  TIMEOUT: 'GitHub did not answer in time.',
  CANCELLED: 'The request was cancelled.',
  TOO_LARGE: 'The response is larger than the allowed limit.',
  UNSUPPORTED: 'This item cannot be shown.',
  BLOCKED_DESTINATION: 'The request target is not allowed.',
  BUSY: 'Too many GitHub requests are running. Try again shortly.',
  UPSTREAM_INVALID: 'GitHub returned data in an unexpected format.',
  UPSTREAM_ERROR: 'GitHub reported a server error.',
});

export const githubErrorSchema = z.strictObject({
  code: githubErrorCodeSchema,
  message: z.string().max(120),
  /** Epoch milliseconds when a retry is sensible. Present for `RATE_LIMITED`. */
  retryAt: z.number().int().nonnegative().optional(),
});
export type GithubError = z.infer<typeof githubErrorSchema>;

export function createGithubError(code: GithubErrorCode, retryAt?: number): GithubError {
  return retryAt === undefined
    ? { code, message: GITHUB_ERROR_MESSAGES[code] }
    : { code, message: GITHUB_ERROR_MESSAGES[code], retryAt };
}

/** Result inside a successful IPC envelope. Domain failures are data, not IPC failures. */
export function githubOutcomeSchema<T extends z.ZodType>(dataSchema: T) {
  return z.discriminatedUnion('ok', [
    z.strictObject({ ok: z.literal(true), data: dataSchema }),
    z.strictObject({ ok: z.literal(false), error: githubErrorSchema }),
  ]);
}
export type GithubOutcome<T> =
  { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: GithubError };
