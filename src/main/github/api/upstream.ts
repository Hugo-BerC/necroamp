import { z } from 'zod';

/**
 * Upstream GitHub REST response shapes. Only the fields NecroGit maps are declared. Unknown fields
 * are stripped (GitHub adds fields over time), declared fields are type-checked and bounded, and a
 * mismatch becomes `UPSTREAM_INVALID`. These types never cross IPC: `mappers.ts` converts them into
 * the strict shared schemas.
 */
const str = (max: number) => z.string().max(max);
const count = z.number().int().nonnegative();

export const upstreamRepoSchema = z.object({
  name: str(200),
  owner: z.object({ login: str(100) }),
  description: str(10_000).nullable().optional(),
  private: z.boolean(),
  fork: z.boolean(),
  archived: z.boolean().optional(),
  stargazers_count: count,
  forks_count: count.optional(),
  open_issues_count: count.optional(),
  language: str(200).nullable().optional(),
  updated_at: str(40),
  pushed_at: str(40).nullable().optional(),
  default_branch: str(255),
  size: count.optional(),
  license: z
    .object({ spdx_id: str(100).nullable().optional(), name: str(200).nullable().optional() })
    .nullable()
    .optional(),
});
export type UpstreamRepo = z.infer<typeof upstreamRepoSchema>;

export const upstreamSearchSchema = z.object({
  total_count: count,
  items: z.array(upstreamRepoSchema).max(100),
});

export const upstreamBranchesSchema = z
  .array(z.object({ name: str(255), protected: z.boolean().optional() }))
  .max(100);

export const upstreamContentItemSchema = z.object({
  type: z.enum(['file', 'dir', 'symlink', 'submodule']),
  name: str(1000),
  path: str(4096),
  sha: str(64),
  size: count,
  content: z.string().optional(),
  encoding: str(20).optional().nullable(),
});
export type UpstreamContentItem = z.infer<typeof upstreamContentItemSchema>;

/** The Contents API returns an array for directories and one object for anything else. */
export const upstreamContentsSchema = z.union([
  z.array(upstreamContentItemSchema).max(1000),
  upstreamContentItemSchema,
]);

export const upstreamWorkflowsSchema = z.object({
  total_count: count,
  workflows: z
    .array(
      z.object({
        id: z.number().int().positive(),
        name: str(1000),
        path: str(4096),
        state: str(40),
      }),
    )
    .max(100),
});

export const upstreamRunsSchema = z.object({
  total_count: count,
  workflow_runs: z
    .array(
      z.object({
        id: z.number().int().positive(),
        workflow_id: count,
        name: str(1000).nullable().optional(),
        display_title: str(10_000).optional(),
        head_branch: str(1000).nullable(),
        event: str(100),
        status: str(40).nullable(),
        conclusion: str(40).nullable(),
        run_number: count,
        created_at: str(40),
        updated_at: str(40),
      }),
    )
    .max(100),
});

export const upstreamUserSchema = z.object({ login: str(100) });

/** Error body. Read in main only for classification, never forwarded or logged. */
export const upstreamErrorSchema = z.object({ message: str(2000).optional() });
