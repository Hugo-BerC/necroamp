import {
  GITHUB_LIMITS,
  classifyRun,
  normalizeRepoPath,
  ownerSchema,
  refSchema,
  repoNameSchema,
  type Branch,
  type DirEntry,
  type RepoDetail,
  type RepoSummary,
  type Workflow,
  type WorkflowRun,
} from '@shared/github';
import type { z } from 'zod';
import type {
  UpstreamContentItem,
  UpstreamRepo,
  upstreamBranchesSchema,
  upstreamRunsSchema,
  upstreamWorkflowsSchema,
} from './upstream';

/** Thrown when upstream data cannot be represented in the shared contract. */
export class UpstreamShapeError extends Error {
  public constructor() {
    super('UPSTREAM_INVALID');
    this.name = 'UpstreamShapeError';
  }
}

function clip(value: string, max: number): string {
  return value.length <= max ? value : value.slice(0, max);
}

function clipNullable(value: string | null | undefined, max: number): string | null {
  return value === null || value === undefined ? null : clip(value, max);
}

export function mapRepoSummary(repo: UpstreamRepo): RepoSummary {
  if (
    !ownerSchema.safeParse(repo.owner.login).success ||
    !repoNameSchema.safeParse(repo.name).success
  ) {
    throw new UpstreamShapeError();
  }
  return {
    owner: repo.owner.login,
    name: repo.name,
    description: clipNullable(repo.description, GITHUB_LIMITS.maxDescriptionLength),
    isPrivate: repo.private,
    isFork: repo.fork,
    isArchived: repo.archived ?? false,
    stars: repo.stargazers_count,
    language: clipNullable(repo.language, 64),
    updatedAt: repo.updated_at,
    defaultBranch: repo.default_branch,
  };
}

export function mapRepoDetail(repo: UpstreamRepo): RepoDetail {
  return {
    ...mapRepoSummary(repo),
    forks: repo.forks_count ?? 0,
    openIssues: repo.open_issues_count ?? 0,
    license: clipNullable(repo.license?.spdx_id ?? repo.license?.name ?? null, 100),
    pushedAt: repo.pushed_at ?? null,
    // GitHub reports size 0 for a repository without commits. The listing confirms it (409 or 404).
    isEmpty: repo.size === 0,
  };
}

export function mapBranches(items: z.infer<typeof upstreamBranchesSchema>): Branch[] {
  return items
    .filter((item) => refSchema.safeParse(item.name).success)
    .map((item) => ({ name: item.name, isProtected: item.protected ?? false }));
}

/**
 * Maps a directory listing. Entries whose name or path would fail the repository path rules are
 * dropped (reported through `dropped`), so a hostile repository cannot hand the renderer a path
 * that later fails validation or escapes the root.
 */
export function mapDirEntries(items: readonly UpstreamContentItem[]): {
  readonly entries: DirEntry[];
  readonly dropped: number;
} {
  const entries: DirEntry[] = [];
  let dropped = 0;
  for (const item of items) {
    const path = normalizeRepoPath(item.path);
    if (
      !path.ok ||
      path.segments.at(-1) !== item.name ||
      item.name.length > GITHUB_LIMITS.maxSegmentLength
    ) {
      dropped += 1;
      continue;
    }
    entries.push({
      name: item.name,
      path: item.path,
      type: item.type,
      size: item.size,
      sha: item.sha,
    });
  }
  entries.sort((a, b) => {
    const rank = (entry: DirEntry): number => (entry.type === 'dir' ? 0 : 1);
    const byType = rank(a) - rank(b);
    if (byType !== 0) return byType;
    const an = a.name.toLowerCase();
    const bn = b.name.toLowerCase();
    return an < bn ? -1 : an > bn ? 1 : 0;
  });
  return { entries: entries.slice(0, GITHUB_LIMITS.maxDirEntries), dropped };
}

export function mapWorkflows(body: z.infer<typeof upstreamWorkflowsSchema>): Workflow[] {
  return body.workflows.map((item) => ({
    id: item.id,
    name: clip(item.name, 200),
    path: clip(item.path, GITHUB_LIMITS.maxPathLength),
    state: item.state,
  }));
}

export function mapRuns(body: z.infer<typeof upstreamRunsSchema>): WorkflowRun[] {
  return body.workflow_runs.map((run) => ({
    id: run.id,
    workflowId: run.workflow_id,
    name: clip(run.name ?? '', 200),
    title: clip(run.display_title ?? '', 300),
    branch:
      run.head_branch !== null && refSchema.safeParse(run.head_branch).success
        ? run.head_branch
        : null,
    event: run.event.slice(0, 40),
    status: run.status,
    conclusion: run.conclusion,
    category: classifyRun(run.status, run.conclusion),
    runNumber: run.run_number,
    createdAt: run.created_at,
    updatedAt: run.updated_at,
  }));
}

export type DecodedContent =
  { readonly kind: 'text'; readonly text: string } | { readonly kind: 'binary' };

const BINARY_SNIFF_BYTES = 8000;

/** Decodes file bytes as UTF-8 text, or reports binary (NUL byte or invalid UTF-8). */
export function decodeContent(bytes: Uint8Array): DecodedContent {
  const sniff = Math.min(bytes.length, BINARY_SNIFF_BYTES);
  for (let index = 0; index < sniff; index += 1) if (bytes[index] === 0) return { kind: 'binary' };
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes);
    return { kind: 'text', text };
  } catch {
    return { kind: 'binary' };
  }
}

/** Decodes the Contents API base64 field. Returns `null` when it is not valid base64. */
export function decodeBase64(content: string): Uint8Array | null {
  const compact = content.replace(/[\r\n]/g, '');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(compact) || compact.length % 4 === 1) return null;
  return new Uint8Array(Buffer.from(compact, 'base64'));
}
