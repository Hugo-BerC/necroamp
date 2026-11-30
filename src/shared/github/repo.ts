import { z } from 'zod';
import { GITHUB_LIMITS } from './limits';
import { ownerSchema, repoNameSchema } from './names';

const isoDateSchema = z.string().max(40);

/** Metadata attached to cached or refetched data. */
export const dataMetaSchema = z.strictObject({
  /** `true` when the data came from the cache because the network or rate limit blocked a refresh. */
  stale: z.boolean(),
  /** Epoch milliseconds of the network fetch that produced the data. */
  fetchedAt: z.number().int().nonnegative(),
});
export type DataMeta = z.infer<typeof dataMetaSchema>;

export const repoSummarySchema = z.strictObject({
  owner: ownerSchema,
  name: repoNameSchema,
  description: z.string().max(GITHUB_LIMITS.maxDescriptionLength).nullable(),
  isPrivate: z.boolean(),
  isFork: z.boolean(),
  isArchived: z.boolean(),
  stars: z.number().int().nonnegative(),
  language: z.string().max(64).nullable(),
  updatedAt: isoDateSchema,
  defaultBranch: z.string().min(1).max(GITHUB_LIMITS.maxRefLength),
});
export type RepoSummary = z.infer<typeof repoSummarySchema>;

export const repoDetailSchema = repoSummarySchema.extend({
  forks: z.number().int().nonnegative(),
  openIssues: z.number().int().nonnegative(),
  license: z.string().max(100).nullable(),
  pushedAt: isoDateSchema.nullable(),
  /** `true` when the repository has no commits to browse (reported size 0 and no pushes). */
  isEmpty: z.boolean(),
});
export type RepoDetail = z.infer<typeof repoDetailSchema>;

export const branchSchema = z.strictObject({
  name: z.string().min(1).max(GITHUB_LIMITS.maxRefLength),
  isProtected: z.boolean(),
});
export type Branch = z.infer<typeof branchSchema>;

export function pagedSchema<T extends z.ZodType>(item: T) {
  return z.strictObject({
    items: z.array(item).max(GITHUB_LIMITS.maxItemsPerPage),
    page: z.number().int().min(1).max(GITHUB_LIMITS.maxPages),
    /** `false` also when the page bound is reached, so the renderer never loops. */
    hasNext: z.boolean(),
    meta: dataMetaSchema,
  });
}
