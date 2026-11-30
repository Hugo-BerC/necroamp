import { describe, expect, it } from 'vitest';
import { ResponseCache } from './response-cache';

const entry = (value: string, size = 10, fetchedAt = 0, ttlMs = 100) => ({
  value,
  etag: `"${value}"`,
  fetchedAt,
  ttlMs,
  size,
});

describe('ResponseCache', () => {
  it('evicts least recently used entries by count', () => {
    const cache = new ResponseCache({ maxEntries: 2, maxBytes: 1000 });
    cache.set('a', entry('a'));
    cache.set('b', entry('b'));
    cache.get('a');
    cache.set('c', entry('c'));
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')?.value).toBe('a');
    expect(cache.size).toBe(2);
  });

  it('evicts by total bytes and refuses oversized entries', () => {
    const cache = new ResponseCache({ maxEntries: 10, maxBytes: 25 });
    cache.set('a', entry('a', 10));
    cache.set('b', entry('b', 10));
    cache.set('c', entry('c', 10));
    expect(cache.get('a')).toBeUndefined();
    expect(cache.bytes).toBe(20);
    cache.set('huge', entry('huge', 26));
    expect(cache.get('huge')).toBeUndefined();
    expect(cache.bytes).toBeLessThanOrEqual(25);
  });

  it('replaces an existing key without double counting', () => {
    const cache = new ResponseCache({ maxEntries: 10, maxBytes: 100 });
    cache.set('a', entry('a', 10));
    cache.set('a', entry('a2', 20));
    expect(cache.bytes).toBe(20);
    expect(cache.size).toBe(1);
  });

  it('judges freshness by ttl and touches after 304', () => {
    const cache = new ResponseCache({ maxEntries: 10, maxBytes: 100 });
    cache.set('a', entry('a', 1, 0, 100));
    const stored = cache.get('a');
    expect(stored && cache.isFresh(stored, 50)).toBe(true);
    expect(stored && cache.isFresh(stored, 100)).toBe(false);
    cache.touch('a', 200);
    const touched = cache.get('a');
    expect(touched?.fetchedAt).toBe(200);
    expect(touched?.etag).toBe('"a"');
  });

  it('purges one identity partition only', () => {
    const cache = new ResponseCache({ maxEntries: 10, maxBytes: 100 });
    cache.set(ResponseCache.key('anon', 'x'), entry('anon'));
    cache.set(ResponseCache.key('user:octo', 'x'), entry('user'));
    cache.purgePartition('user:octo');
    expect(cache.get(ResponseCache.key('user:octo', 'x'))).toBeUndefined();
    expect(cache.get(ResponseCache.key('anon', 'x'))?.value).toBe('anon');
    cache.clear();
    expect(cache.size).toBe(0);
    expect(cache.bytes).toBe(0);
  });
});
