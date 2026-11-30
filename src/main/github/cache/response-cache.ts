import { GITHUB_LIMITS } from '@shared/github';

export interface CacheEntry<T> {
  readonly value: T;
  readonly etag: string | null;
  /** Epoch milliseconds of the network response that produced or confirmed the value. */
  readonly fetchedAt: number;
  readonly ttlMs: number;
  readonly size: number;
}

export interface CacheLimits {
  readonly maxEntries: number;
  readonly maxBytes: number;
}

/**
 * Bounded in-memory LRU (ADR 0013 item 5). Keys are `partition|key`, where the partition is `anon`
 * or the signed-in identity, so authenticated and anonymous data never mix. Nothing is written to
 * disk. Pure: the caller passes times, so tests need no fake timers.
 */
export class ResponseCache {
  private readonly entries = new Map<string, CacheEntry<unknown>>();
  private totalBytes = 0;
  private readonly limits: CacheLimits;

  public constructor(
    limits: CacheLimits = {
      maxEntries: GITHUB_LIMITS.cacheMaxEntries,
      maxBytes: GITHUB_LIMITS.cacheMaxBytes,
    },
  ) {
    this.limits = limits;
  }

  public static key(partition: string, key: string): string {
    return `${partition}|${key}`;
  }

  public get size(): number {
    return this.entries.size;
  }

  public get bytes(): number {
    return this.totalBytes;
  }

  /** Returns the entry and marks it most recently used. */
  public get<T>(key: string): CacheEntry<T> | undefined {
    const entry = this.entries.get(key);
    if (entry === undefined) return undefined;
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry as CacheEntry<T>;
  }

  public isFresh(entry: CacheEntry<unknown>, now: number): boolean {
    return now - entry.fetchedAt < entry.ttlMs && now >= entry.fetchedAt;
  }

  /** Stores an entry. Entries larger than the byte bound are not cached. */
  public set<T>(key: string, entry: CacheEntry<T>): void {
    this.delete(key);
    if (entry.size > this.limits.maxBytes || this.limits.maxEntries <= 0) return;
    this.entries.set(key, entry);
    this.totalBytes += entry.size;
    while (this.entries.size > this.limits.maxEntries || this.totalBytes > this.limits.maxBytes) {
      const oldest = this.entries.keys().next();
      if (oldest.done === true) break;
      this.delete(oldest.value);
    }
  }

  /** Refreshes `fetchedAt` after a 304, keeping value and etag. */
  public touch(key: string, now: number): void {
    const entry = this.entries.get(key);
    if (entry !== undefined) this.set(key, { ...entry, fetchedAt: now });
  }

  public delete(key: string): void {
    const entry = this.entries.get(key);
    if (entry === undefined) return;
    this.entries.delete(key);
    this.totalBytes -= entry.size;
  }

  /** Removes every entry of a partition (sign-out, expiry). */
  public purgePartition(partition: string): void {
    const prefix = `${partition}|`;
    for (const key of [...this.entries.keys()]) if (key.startsWith(prefix)) this.delete(key);
  }

  public clear(): void {
    this.entries.clear();
    this.totalBytes = 0;
  }
}
