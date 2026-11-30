/**
 * NecroGit limits (ADR 0013 item 3). One file, so reviewers see every bound in one place.
 * All sizes are bytes, all durations milliseconds.
 */
export const GITHUB_LIMITS = {
  requestTimeoutMs: 15_000,
  deviceFlowPollTimeoutMs: 10_000,
  maxJsonBytes: 2 * 1024 * 1024,
  maxFileBytes: 1024 * 1024,
  maxReadmeBytes: 512 * 1024,
  maxDirEntries: 1000,
  perPageDefault: 30,
  perPageMax: 100,
  maxPages: 5,
  maxInFlight: 8,
  maxQueued: 16,
  maxQueryLength: 256,
  maxUrlLength: 2048,
  maxRefLength: 255,
  maxPathLength: 1024,
  maxPathSegments: 64,
  maxSegmentLength: 255,
  maxOwnerLength: 39,
  maxRepoLength: 100,
  maxTrackedRequests: 64,
  cacheMaxEntries: 200,
  cacheMaxBytes: 8 * 1024 * 1024,
  listTtlMs: 60_000,
  blobTtlMs: 5 * 60_000,
  maxDescriptionLength: 500,
  maxItemsPerPage: 100,
} as const;
