import { z } from 'zod';

const bucketSchema = z.strictObject({
  limit: z.number().int().nonnegative(),
  remaining: z.number().int().nonnegative(),
  /** Epoch milliseconds. */
  resetAt: z.number().int().nonnegative(),
});

/** Visible rate-limit state (ADR 0013 item 6). `null` means nothing observed yet. */
export const rateLimitStateSchema = z.strictObject({
  core: bucketSchema.nullable(),
  search: bucketSchema.nullable(),
  /** Secondary-limit retry time, epoch milliseconds, or `null`. */
  retryAt: z.number().int().nonnegative().nullable(),
});
export type RateLimitState = z.infer<typeof rateLimitStateSchema>;
export type RateLimitBucket = z.infer<typeof bucketSchema>;

export const EMPTY_RATE_LIMIT_STATE: RateLimitState = Object.freeze({
  core: null,
  search: null,
  retryAt: null,
});
