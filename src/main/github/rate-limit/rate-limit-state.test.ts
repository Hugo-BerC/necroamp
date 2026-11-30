import { describe, expect, it } from 'vitest';
import {
  RateLimitTracker,
  isRateLimitResponse,
  parseRateLimitHeaders,
  parseRetryAt,
} from './rate-limit-state';

const h = (values: Record<string, string>) => new Headers(values);

describe('rate-limit parsing', () => {
  it('reads the primary bucket and resource', () => {
    expect(
      parseRateLimitHeaders(
        h({
          'x-ratelimit-limit': '10',
          'x-ratelimit-remaining': '3',
          'x-ratelimit-reset': '1700000000',
          'x-ratelimit-resource': 'search',
        }),
      ),
    ).toEqual({ resource: 'search', bucket: { limit: 10, remaining: 3, resetAt: 1700000000000 } });
    expect(parseRateLimitHeaders(h({ 'x-ratelimit-limit': 'x' }))).toBeNull();
  });

  it('classifies 403 and 429 responses', () => {
    expect(isRateLimitResponse(429, h({}))).toBe(true);
    expect(isRateLimitResponse(403, h({ 'x-ratelimit-remaining': '0' }))).toBe(true);
    expect(isRateLimitResponse(403, h({ 'retry-after': '30' }))).toBe(true);
    expect(isRateLimitResponse(403, h({ 'x-ratelimit-remaining': '5' }))).toBe(false);
    expect(isRateLimitResponse(404, h({ 'x-ratelimit-remaining': '0' }))).toBe(false);
  });

  it('computes secondary retry times, bounded to one hour', () => {
    expect(parseRetryAt(403, h({ 'retry-after': '30' }), 1000)).toBe(31_000);
    expect(parseRetryAt(429, h({ 'retry-after': '999999' }), 0)).toBe(3_600_000);
    expect(parseRetryAt(429, h({}), 0)).toBe(60_000);
    expect(parseRetryAt(403, h({ 'x-ratelimit-remaining': '0' }), 0)).toBeNull();
    expect(parseRetryAt(200, h({ 'retry-after': '30' }), 0)).toBeNull();
  });
});

describe('RateLimitTracker', () => {
  it('closes the gate while a bucket is empty and reopens after reset', () => {
    const tracker = new RateLimitTracker();
    expect(tracker.gate('core', 0).open).toBe(true);
    tracker.observe(
      403,
      h({ 'x-ratelimit-limit': '60', 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '100' }),
      0,
    );
    expect(tracker.gate('core', 50_000)).toEqual({ open: false, retryAt: 100_000 });
    expect(tracker.gate('search', 50_000).open).toBe(true);
    expect(tracker.gate('core', 100_000).open).toBe(true);
  });

  it('closes every resource inside a secondary window and expires it', () => {
    const tracker = new RateLimitTracker();
    expect(tracker.observe(429, h({ 'retry-after': '10' }), 0)).toBe(true);
    expect(tracker.gate('search', 5_000)).toEqual({ open: false, retryAt: 10_000 });
    expect(tracker.expire(10_000)).toBe(true);
    expect(tracker.snapshot().retryAt).toBeNull();
    expect(tracker.expire(10_000)).toBe(false);
  });

  it('reports unchanged state and resets', () => {
    const tracker = new RateLimitTracker();
    const headers = h({
      'x-ratelimit-limit': '60',
      'x-ratelimit-remaining': '9',
      'x-ratelimit-reset': '1',
    });
    expect(tracker.observe(200, headers, 0)).toBe(true);
    expect(tracker.observe(200, headers, 0)).toBe(false);
    tracker.reset();
    expect(tracker.snapshot()).toEqual({ core: null, search: null, retryAt: null });
  });
});
