import { z } from 'zod';
import { GITHUB_LIMITS } from './limits';
import { ownerSchema, refSchema, repoNameSchema, repoPathSchema } from './names';
import { dataMetaSchema } from './repo';

export const dirEntryTypeSchema = z.enum(['file', 'dir', 'symlink', 'submodule']);
export type DirEntryType = z.infer<typeof dirEntryTypeSchema>;

export const dirEntrySchema = z.strictObject({
  name: z.string().min(1).max(GITHUB_LIMITS.maxSegmentLength),
  path: repoPathSchema,
  type: dirEntryTypeSchema,
  size: z.number().int().nonnegative(),
  sha: z.string().max(64),
});
export type DirEntry = z.infer<typeof dirEntrySchema>;

const locationShape = {
  owner: ownerSchema,
  repo: repoNameSchema,
  ref: refSchema,
  path: repoPathSchema,
} as const;

export const dirListingSchema = z.strictObject({
  ...locationShape,
  /** Directories first, then files, each sorted by name (case-insensitive). */
  entries: z.array(dirEntrySchema).max(GITHUB_LIMITS.maxDirEntries),
  /** `true` when the listing exceeded the displayed-entry bound or the repository is empty. */
  truncated: z.boolean(),
  empty: z.boolean(),
  meta: dataMetaSchema,
});
export type DirListing = z.infer<typeof dirListingSchema>;

const fileBase = {
  ...locationShape,
  name: z.string().min(1).max(GITHUB_LIMITS.maxSegmentLength),
  size: z.number().int().nonnegative(),
  sha: z.string().max(64),
  meta: dataMetaSchema,
} as const;

/**
 * File content as inert data. `text` is decoded UTF-8 and bounded. `binary`, `tooLarge`, `symlink`
 * and `submodule` carry no content.
 */
export const fileContentSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    ...fileBase,
    kind: z.literal('text'),
    text: z.string().max(GITHUB_LIMITS.maxFileBytes),
  }),
  z.strictObject({ ...fileBase, kind: z.literal('binary') }),
  z.strictObject({ ...fileBase, kind: z.literal('tooLarge'), limit: z.number().int().positive() }),
  z.strictObject({ ...fileBase, kind: z.literal('symlink') }),
  z.strictObject({ ...fileBase, kind: z.literal('submodule') }),
]);
export type FileContent = z.infer<typeof fileContentSchema>;
