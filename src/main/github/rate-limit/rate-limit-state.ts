import type { RateLimitBucket, RateLimitState } from '@shared/github';
import { EMPTY_RATE_LIMIT_STATE } from '@shared/github';

export type RateResource = 'core' | 'search';

export interface HeaderReader {
  get(name: string): string | null;
}

function intHeader(headers: HeaderReader, name: string): number | null {
  const raw = headers.get(name);
  if (raw === null || !/^\d{1,15}$/.test(raw.trim())) return null;
  return Number(raw.trim());
}

/** Reads `x-ratelimit-*`. Returns `null` when the headers are absent or malformed. */
export function parseRateLimitHeaders(
  headers: HeaderReader,
): { readonly resource: RateResource; readonly bucket: RateLimitBucket } | null {
  const limit = intHeader(headers, 'x-ratelimit-limit');
  const remaining = intHeader(headers, 'x-ratelimit-remaining');
  const reset = intHeader(headers, 'x-ratelimit-reset');
  if (limit === null || remaining === null || reset === null) return null;
  const resource = headers.get('x-ratelimit-resource') === 'search' ? 'search' : 'core';
  return { resource, bucket: { limit, remaining, resetAt: reset * 1000 } };
}

/**
 * Returns the time a secondary limit allows a retry, or `null`. A `retry-after` header on a 403 or
 * 429 is honored. A 403 or 429 without it but with `remaining: 0` is a primary limit and is covered
 * by the bucket. GitHub asks clients to wait at least one minute otherwise (ASSUMED, see notes).
 */
export function parseRetryAt(status: number, headers: HeaderReader, now: number): number | null {
  if (status !== 403 && status !== 429) return null;
  const retryAfter = intHeader(headers, 'retry-after');
  if (retryAfter !== null) return now + Math.min(retryAfter, 3600) * 1000;
  if (intHeader(headers, 'x-ratelimit-remaining') === 0) return null;
  return status === 429 ? now + 60_000 : null;
}

/** `true` when a 403 or 429 response is a rate-limit response rather than a permission error. */
export function isRateLimitResponse(status: number, headers: HeaderReader): boolean {
  if (status === 429) return true;
  if (status !== 403) return false;
  return headers.get('retry-after') !== null || intHeader(headers, 'x-ratelimit-remaining') === 0;
}

export type GateDecision =
  { readonly open: true } | { readonly open: false; readonly retryAt: number };

/**
 * Pure rate-limit tracker (ADR 0013 item 6). No automatic retries: while a bucket is empty before
 * its reset, or a secondary retry window is open, the gate is closed and callers fail fast.
 */
export class RateLimitTracker {
  private state: RateLimitState = EMPTY_RATE_LIMIT_STATE;

  public snapshot(): RateLimitState {
    return this.state;
  }

  /** Returns `true` when the visible state changed. */
  public observe(status: number, headers: HeaderReader, now: number): boolean {
    const before = this.state;
    const parsed = parseRateLimitHeaders(headers);
    let next = before;
    if (parsed !== null) next = { ...next, [parsed.resource]: parsed.bucket };
    const retryAt = parseRetryAt(status, headers, now);
    if (retryAt !== null) next = { ...next, retryAt: Math.max(retryAt, next.retryAt ?? 0) };
    this.state = next;
    return next !== before && JSON.stringify(next) !== JSON.stringify(before);
  }

  public gate(resource: RateResource, now: number): GateDecision {
    const { retryAt } = this.state;
    if (retryAt !== null && now < retryAt) return { open: false, retryAt };
    const bucket = this.state[resource];
    if (bucket !== null && bucket.remaining === 0 && now < bucket.resetAt) {
      return { open: false, retryAt: bucket.resetAt };
    }
    return { open: true };
  }

  /** Clears expired windows so the visible state does not show a past retry time. */
  public expire(now: number): boolean {
    if (this.state.retryAt !== null && now >= this.state.retryAt) {
      this.state = { ...this.state, retryAt: null };
      return true;
    }
    return false;
  }

  public reset(): void {
    this.state = EMPTY_RATE_LIMIT_STATE;
  }
}
