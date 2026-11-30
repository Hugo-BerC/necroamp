import { z } from 'zod';
import { ipcResultSchema } from '../ipc/result';
import { devicePromptSchema, authStateSchema } from './auth';
import { dirListingSchema, fileContentSchema } from './contents';
import { workflowRunSchema, workflowSchema } from './actions';
import { githubOutcomeSchema } from './errors';
import { GITHUB_LIMITS } from './limits';
import {
  ownerSchema,
  pageSchema,
  refSchema,
  repoNameSchema,
  repoPathSchema,
  searchQuerySchema,
} from './names';
import { rateLimitStateSchema } from './rate-limit';
import {
  branchSchema,
  dataMetaSchema,
  pagedSchema,
  repoDetailSchema,
  repoSummarySchema,
} from './repo';

/**
 * Request and response schemas for the `github:*` channels (design section 4). Requests are
 * one-element tuples because `registerHandler` parses the invoke argument list. Renderers send
 * structured values, never URLs, and every id is validated again in main.
 */

const requestIdSchema = z.uuid();
/** Requests with the same scope supersede each other (the older one is aborted). */
const scopeSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_.:-]+$/);

const envelope = {
  requestId: requestIdSchema,
  scope: scopeSchema.optional(),
} as const;

const repoRef = { owner: ownerSchema, repo: repoNameSchema } as const;

function response<T extends z.ZodType>(data: T) {
  return ipcResultSchema(githubOutcomeSchema(data));
}

export const githubStateSchema = z.strictObject({
  auth: authStateSchema,
  rateLimit: rateLimitStateSchema,
  /** `false` after the last network attempt failed with a connectivity error. */
  online: z.boolean(),
});
export type GithubState = z.infer<typeof githubStateSchema>;

/** `github:get-state` */
export const githubGetStateRequestSchema = z.tuple([]);
export const githubGetStateResponseSchema = ipcResultSchema(githubStateSchema);

/** `github:search-repos` */
export const githubSearchReposRequestSchema = z.tuple([
  z.strictObject({ ...envelope, query: searchQuerySchema, page: pageSchema }),
]);
export const githubSearchReposResponseSchema = response(pagedSchema(repoSummarySchema));
export type GithubSearchReposRequest = z.infer<typeof githubSearchReposRequestSchema>[0];

/** `github:get-repo` */
export const githubGetRepoRequestSchema = z.tuple([
  z.strictObject({ ...envelope, ...repoRef, refresh: z.boolean().optional() }),
]);
export const githubGetRepoResponseSchema = response(
  z.strictObject({ repo: repoDetailSchema, meta: dataMetaSchema }),
);
export type GithubGetRepoRequest = z.infer<typeof githubGetRepoRequestSchema>[0];

/** `github:list-branches` */
export const githubListBranchesRequestSchema = z.tuple([
  z.strictObject({ ...envelope, ...repoRef, page: pageSchema }),
]);
export const githubListBranchesResponseSchema = response(pagedSchema(branchSchema));
export type GithubListBranchesRequest = z.infer<typeof githubListBranchesRequestSchema>[0];

/** `github:list-dir` */
export const githubListDirRequestSchema = z.tuple([
  z.strictObject({
    ...envelope,
    ...repoRef,
    ref: refSchema,
    path: repoPathSchema,
    refresh: z.boolean().optional(),
  }),
]);
export const githubListDirResponseSchema = response(dirListingSchema);
export type GithubListDirRequest = z.infer<typeof githubListDirRequestSchema>[0];

/** `github:get-file` */
export const githubGetFileRequestSchema = z.tuple([
  z.strictObject({
    ...envelope,
    ...repoRef,
    ref: refSchema,
    path: repoPathSchema,
    refresh: z.boolean().optional(),
  }),
]);
export const githubGetFileResponseSchema = response(fileContentSchema);
export type GithubGetFileRequest = z.infer<typeof githubGetFileRequestSchema>[0];

/** `github:get-readme`. `dir` is the directory to look in (`''` for the repository root). */
export const githubGetReadmeRequestSchema = z.tuple([
  z.strictObject({
    ...envelope,
    ...repoRef,
    ref: refSchema,
    dir: repoPathSchema,
    refresh: z.boolean().optional(),
  }),
]);
export const githubGetReadmeResponseSchema = response(fileContentSchema);
export type GithubGetReadmeRequest = z.infer<typeof githubGetReadmeRequestSchema>[0];

/** `github:list-workflows` */
export const githubListWorkflowsRequestSchema = z.tuple([
  z.strictObject({ ...envelope, ...repoRef, refresh: z.boolean().optional() }),
]);
export const githubListWorkflowsResponseSchema = response(
  z.strictObject({
    items: z.array(workflowSchema).max(GITHUB_LIMITS.maxItemsPerPage),
    meta: dataMetaSchema,
  }),
);
export type GithubListWorkflowsRequest = z.infer<typeof githubListWorkflowsRequestSchema>[0];

/** `github:list-runs`. `workflowId` filters by workflow, `branch` by branch name. */
export const githubListRunsRequestSchema = z.tuple([
  z.strictObject({
    ...envelope,
    ...repoRef,
    workflowId: z.number().int().positive().optional(),
    branch: refSchema.optional(),
    page: pageSchema,
    refresh: z.boolean().optional(),
  }),
]);
export const githubListRunsResponseSchema = response(pagedSchema(workflowRunSchema));
export type GithubListRunsRequest = z.infer<typeof githubListRunsRequestSchema>[0];

/** `github:list-my-repos` (signed in). */
export const githubListMyReposRequestSchema = z.tuple([
  z.strictObject({ ...envelope, page: pageSchema }),
]);
export const githubListMyReposResponseSchema = response(pagedSchema(repoSummarySchema));
export type GithubListMyReposRequest = z.infer<typeof githubListMyReposRequestSchema>[0];

/** `github:open-external`: either a validated `https:` URL or a structured GitHub target. */
// `shared` has no URL global. The shape check here is deliberately coarse (https scheme, no
// userinfo, no whitespace or control characters). The main process re-parses with `URL`.
const externalUrlSchema = z
  .string()
  .max(GITHUB_LIMITS.maxUrlLength)
  // eslint-disable-next-line no-control-regex -- the point is to reject control characters.
  .regex(/^https:\/\/[^\s\u0000-\u001f\u007f/@?#\\]+(?:[/?#][^\s\u0000-\u001f\u007f]*)?$/);
export const githubOpenExternalRequestSchema = z.tuple([
  z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('url'), url: externalUrlSchema }),
    z.strictObject({ kind: z.literal('repo'), ...repoRef }),
    z.strictObject({ kind: z.literal('file'), ...repoRef, ref: refSchema, path: repoPathSchema }),
    z.strictObject({ kind: z.literal('run'), ...repoRef, runId: z.number().int().positive() }),
    z.strictObject({ kind: z.literal('device-verification') }),
  ]),
]);
export const githubOpenExternalResponseSchema = response(z.strictObject({ opened: z.boolean() }));
export type GithubOpenExternalRequest = z.infer<typeof githubOpenExternalRequestSchema>[0];

/** `github:cancel` */
export const githubCancelRequestSchema = z.tuple([z.strictObject({ requestId: requestIdSchema })]);
export const githubCancelResponseSchema = ipcResultSchema(
  z.strictObject({ cancelled: z.boolean() }),
);

/** `github:auth-start` */
export const githubAuthStartRequestSchema = z.tuple([]);
export const githubAuthStartResponseSchema = response(devicePromptSchema);

/** `github:auth-cancel` and `github:sign-out` */
export const githubAuthCancelRequestSchema = z.tuple([]);
export const githubSignOutRequestSchema = z.tuple([]);
export const githubOkResponseSchema = ipcResultSchema(z.strictObject({ ok: z.literal(true) }));

/** Push event `github:state-changed`. The preload validates it before delivery. */
export const githubStateChangedEventSchema = githubStateSchema;
