import { IPC_CHANNELS } from '@shared/ipc';
import {
  createGithubError,
  githubAuthCancelRequestSchema,
  githubAuthStartRequestSchema,
  githubAuthStartResponseSchema,
  githubCancelRequestSchema,
  githubCancelResponseSchema,
  githubGetFileRequestSchema,
  githubGetFileResponseSchema,
  githubGetReadmeRequestSchema,
  githubGetReadmeResponseSchema,
  githubGetRepoRequestSchema,
  githubGetRepoResponseSchema,
  githubGetStateRequestSchema,
  githubGetStateResponseSchema,
  githubListBranchesRequestSchema,
  githubListBranchesResponseSchema,
  githubListDirRequestSchema,
  githubListDirResponseSchema,
  githubListMyReposRequestSchema,
  githubListMyReposResponseSchema,
  githubListRunsRequestSchema,
  githubListRunsResponseSchema,
  githubListWorkflowsRequestSchema,
  githubListWorkflowsResponseSchema,
  githubOkResponseSchema,
  githubOpenExternalRequestSchema,
  githubOpenExternalResponseSchema,
  githubSearchReposRequestSchema,
  githubSearchReposResponseSchema,
  githubSignOutRequestSchema,
} from '@shared/github';
import type { ExternalTarget, GithubService } from '../github/github-service';
import type { Logger } from '../logging/logger';
import type { SenderEventLike } from '../security/sender-validation';
import { registerHandler, type IpcMainLike } from './register-handler';

export interface GithubHandlerDeps {
  readonly ipcMain: IpcMainLike;
  readonly github: GithubService;
  /**
   * Allow-listed external-link wrapper (desktop-engineer, ADR 0013 item 10). Receives an already
   * validated `https:` URL; it shows a confirm dialog when `isGithubHost` is `false`. Resolves
   * `true` when the link was opened.
   */
  readonly openLink: (target: ExternalTarget) => Promise<boolean>;
  readonly isTrustedSender: (event: SenderEventLike) => boolean;
  readonly log: Logger;
}

/**
 * The `github:*` invoke channels (design section 4). Every request is parsed by a strict schema in
 * `registerHandler`; GitHub failures travel as typed data inside `{ ok: true }`. Logs carry the
 * channel and an error code at most.
 */
export function registerGithubHandlers(deps: GithubHandlerDeps): () => void {
  const { ipcMain, github, openLink, isTrustedSender, log } = deps;
  const common = { ipcMain, isTrustedSender, log } as const;
  const disposers = [
    registerHandler({
      ...common,
      channel: IPC_CHANNELS.githubGetState,
      requestSchema: githubGetStateRequestSchema,
      responseSchema: githubGetStateResponseSchema,
      handler: () => ({ ok: true, data: github.getState() }),
    }),
    registerHandler({
      ...common,
      channel: IPC_CHANNELS.githubSearchRepos,
      requestSchema: githubSearchReposRequestSchema,
      responseSchema: githubSearchReposResponseSchema,
      handler: async ([request]) => ({ ok: true, data: await github.searchRepos(request) }),
    }),
    registerHandler({
      ...common,
      channel: IPC_CHANNELS.githubGetRepo,
      requestSchema: githubGetRepoRequestSchema,
      responseSchema: githubGetRepoResponseSchema,
      handler: async ([request]) => ({ ok: true, data: await github.getRepo(request) }),
    }),
    registerHandler({
      ...common,
      channel: IPC_CHANNELS.githubListBranches,
      requestSchema: githubListBranchesRequestSchema,
      responseSchema: githubListBranchesResponseSchema,
      handler: async ([request]) => ({ ok: true, data: await github.listBranches(request) }),
    }),
    registerHandler({
      ...common,
      channel: IPC_CHANNELS.githubListDir,
      requestSchema: githubListDirRequestSchema,
      responseSchema: githubListDirResponseSchema,
      handler: async ([request]) => ({ ok: true, data: await github.listDir(request) }),
    }),
    registerHandler({
      ...common,
      channel: IPC_CHANNELS.githubGetFile,
      requestSchema: githubGetFileRequestSchema,
      responseSchema: githubGetFileResponseSchema,
      handler: async ([request]) => ({ ok: true, data: await github.getFile(request) }),
    }),
    registerHandler({
      ...common,
      channel: IPC_CHANNELS.githubGetReadme,
      requestSchema: githubGetReadmeRequestSchema,
      responseSchema: githubGetReadmeResponseSchema,
      handler: async ([request]) => ({ ok: true, data: await github.getReadme(request) }),
    }),
    registerHandler({
      ...common,
      channel: IPC_CHANNELS.githubListWorkflows,
      requestSchema: githubListWorkflowsRequestSchema,
      responseSchema: githubListWorkflowsResponseSchema,
      handler: async ([request]) => ({ ok: true, data: await github.listWorkflows(request) }),
    }),
    registerHandler({
      ...common,
      channel: IPC_CHANNELS.githubListRuns,
      requestSchema: githubListRunsRequestSchema,
      responseSchema: githubListRunsResponseSchema,
      handler: async ([request]) => ({ ok: true, data: await github.listRuns(request) }),
    }),
    registerHandler({
      ...common,
      channel: IPC_CHANNELS.githubListMyRepos,
      requestSchema: githubListMyReposRequestSchema,
      responseSchema: githubListMyReposResponseSchema,
      handler: async ([request]) => ({ ok: true, data: await github.listMyRepos(request) }),
    }),
    registerHandler({
      ...common,
      channel: IPC_CHANNELS.githubOpenExternal,
      requestSchema: githubOpenExternalRequestSchema,
      responseSchema: githubOpenExternalResponseSchema,
      handler: async ([request]) => {
        const target = github.resolveExternal(request);
        if (target === null) {
          log.warn('github.external_blocked', { channel: IPC_CHANNELS.githubOpenExternal });
          return {
            ok: true,
            data: { ok: false as const, error: createGithubError('BLOCKED_DESTINATION') },
          };
        }
        const opened = await openLink(target);
        return { ok: true, data: { ok: true as const, data: { opened } } };
      },
    }),
    registerHandler({
      ...common,
      channel: IPC_CHANNELS.githubCancel,
      requestSchema: githubCancelRequestSchema,
      responseSchema: githubCancelResponseSchema,
      handler: ([request]) => ({ ok: true, data: { cancelled: github.cancel(request.requestId) } }),
    }),
    registerHandler({
      ...common,
      channel: IPC_CHANNELS.githubAuthStart,
      requestSchema: githubAuthStartRequestSchema,
      responseSchema: githubAuthStartResponseSchema,
      handler: async () => {
        const outcome = await github.authStart();
        if (!outcome.ok) log.info('github.auth_start_failed', { code: outcome.error.code });
        return { ok: true, data: outcome };
      },
    }),
    registerHandler({
      ...common,
      channel: IPC_CHANNELS.githubAuthCancel,
      requestSchema: githubAuthCancelRequestSchema,
      responseSchema: githubOkResponseSchema,
      handler: () => {
        github.authCancel();
        return { ok: true, data: { ok: true as const } };
      },
    }),
    registerHandler({
      ...common,
      channel: IPC_CHANNELS.githubSignOut,
      requestSchema: githubSignOutRequestSchema,
      responseSchema: githubOkResponseSchema,
      handler: async () => {
        await github.signOut();
        return { ok: true, data: { ok: true as const } };
      },
    }),
  ];
  return () => {
    for (const dispose of disposers) dispose();
  };
}
