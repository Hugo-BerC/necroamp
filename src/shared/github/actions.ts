import { z } from 'zod';
import { GITHUB_LIMITS } from './limits';
import { refSchema } from './names';

export const workflowSchema = z.strictObject({
  id: z.number().int().positive(),
  name: z.string().max(200),
  path: z.string().max(GITHUB_LIMITS.maxPathLength),
  state: z.string().max(40),
});
export type Workflow = z.infer<typeof workflowSchema>;

export const RUN_CATEGORIES = [
  'queued',
  'inProgress',
  'success',
  'failure',
  'cancelled',
  'other',
] as const;
export const runCategorySchema = z.enum(RUN_CATEGORIES);
export type RunCategory = z.infer<typeof runCategorySchema>;

const QUEUED_STATUSES: ReadonlySet<string> = new Set(['queued', 'waiting', 'requested', 'pending']);
const FAILURE_CONCLUSIONS: ReadonlySet<string> = new Set([
  'failure',
  'timed_out',
  'startup_failure',
]);

/** Pure mapping from GitHub's status and conclusion strings to one visual category. */
export function classifyRun(status: string | null, conclusion: string | null): RunCategory {
  if (status === 'in_progress') return 'inProgress';
  if (status !== null && QUEUED_STATUSES.has(status)) return 'queued';
  if (status === 'completed' || (status === null && conclusion !== null)) {
    if (conclusion === 'success') return 'success';
    if (conclusion === 'cancelled') return 'cancelled';
    if (conclusion !== null && FAILURE_CONCLUSIONS.has(conclusion)) return 'failure';
  }
  return 'other';
}

export const workflowRunSchema = z.strictObject({
  id: z.number().int().positive(),
  workflowId: z.number().int().nonnegative(),
  name: z.string().max(200),
  title: z.string().max(300),
  branch: refSchema.nullable(),
  event: z.string().max(40),
  status: z.string().max(40).nullable(),
  conclusion: z.string().max(40).nullable(),
  category: runCategorySchema,
  runNumber: z.number().int().nonnegative(),
  createdAt: z.string().max(40),
  updatedAt: z.string().max(40),
});
export type WorkflowRun = z.infer<typeof workflowRunSchema>;
