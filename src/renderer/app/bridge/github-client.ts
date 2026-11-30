import type { z } from 'zod';
import {
  githubAuthStartResponseSchema,
  githubCancelResponseSchema,
  githubGetFileResponseSchema,
  githubGetReadmeResponseSchema,
  githubGetRepoResponseSchema,
  githubGetStateResponseSchema,
  githubListBranchesResponseSchema,
  githubListDirResponseSchema,
  githubListMyReposResponseSchema,
  githubListRunsResponseSchema,
  githubListWorkflowsResponseSchema,
  githubOkResponseSchema,
  githubOpenExternalResponseSchema,
  githubSearchReposResponseSchema,
  githubStateChangedEventSchema,
} from '@shared/github';
import type { ClientResult, GithubClient } from '@renderer/stores/necrogit-store';
import { readBridgeGroup, type BridgeHost } from './necroamp-client';

/**
 * Renderer adapter for `window.necroamp.github` (ADR 0013). The bridge value is untrusted: it is
 * narrowed from `unknown`, and every response is parsed with the shared schema again, even though
 * the preload already did. Failures become fixed codes. Exception text, which could carry
 * internals, is dropped.
 */
type Method = (...args: unknown[]) => unknown;

function readGroup(host: BridgeHost): Readonly<Record<string, unknown>> | undefined {
  return readBridgeGroup(host, 'github');
}

const UNAVAILABLE = { ok: false, error: { code: 'UNAVAILABLE' } } as const;
const FAILED = { ok: false, error: { code: 'FAILED' } } as const;
const INVALID_RESPONSE = { ok: false, error: { code: 'INVALID_RESPONSE' } } as const;
const INVALID_REQUEST = { ok: false, error: { code: 'INVALID_REQUEST' } } as const;

/** Maps a bridge answer that is not a successful envelope to a distinguishable UI error. */
function envelopeFailure(raw: unknown): typeof FAILED | typeof INVALID_REQUEST {
  const code: unknown =
    typeof raw === 'object' && raw !== null && 'error' in raw
      ? (raw as { error?: { code?: unknown } }).error?.code
      : undefined;
  return code === 'INVALID_PAYLOAD' ? INVALID_REQUEST : FAILED;
}

/** Data type of a `{ ok, data: { ok, data } }` response (IPC envelope around a GitHub outcome). */
type OkData<O> = O extends { readonly ok: true; readonly data: infer D } ? D : never;
type OutcomeData<O> = OkData<OkData<O>>;
/** Data type of a single-envelope `{ ok, data }` response. */
type EnvelopeData<O> = OkData<O>;

export function createGithubClient(host: BridgeHost): GithubClient {
  /** Calls one bridge method. Resolves `undefined` when the method is missing or throws. */
  async function invoke(
    name: string,
    args: readonly unknown[],
  ): Promise<{ readonly raw: unknown } | 'unavailable' | 'failed'> {
    const group = readGroup(host);
    const method = group?.[name];
    if (group === undefined || typeof method !== 'function') {
      return 'unavailable';
    }
    try {
      // Called through the group object so `this` is preserved.
      return { raw: await Promise.resolve((method as Method).apply(group, [...args])) };
    } catch {
      return 'failed';
    }
  }

  async function outcome<S extends z.ZodType>(
    name: string,
    schema: S,
    ...args: unknown[]
  ): Promise<ClientResult<OutcomeData<z.output<S>>>> {
    const sent = await invoke(name, args);
    if (sent === 'unavailable') return UNAVAILABLE;
    if (sent === 'failed') return FAILED;
    const parsed = schema.safeParse(sent.raw) as z.ZodSafeParseResult<
      | { ok: true; data: { ok: true; data: OutcomeData<z.output<S>> } }
      | {
          ok: true;
          data: { ok: false; error: { code: never; retryAt?: number } };
        }
      | { ok: false }
    >;
    if (!parsed.success) return INVALID_RESPONSE;
    if (!parsed.data.ok) return envelopeFailure(sent.raw);
    const inner = parsed.data.data;
    if (inner.ok) {
      return { ok: true, data: inner.data };
    }
    return inner.error.retryAt === undefined
      ? { ok: false, error: { code: inner.error.code } }
      : { ok: false, error: { code: inner.error.code, retryAt: inner.error.retryAt } };
  }

  async function envelope<S extends z.ZodType>(
    name: string,
    schema: S,
    ...args: unknown[]
  ): Promise<ClientResult<EnvelopeData<z.output<S>>>> {
    const sent = await invoke(name, args);
    if (sent === 'unavailable') return UNAVAILABLE;
    if (sent === 'failed') return FAILED;
    const parsed = schema.safeParse(sent.raw) as z.ZodSafeParseResult<
      { ok: true; data: EnvelopeData<z.output<S>> } | { ok: false }
    >;
    if (!parsed.success) return INVALID_RESPONSE;
    if (!parsed.data.ok) return envelopeFailure(sent.raw);
    return { ok: true, data: parsed.data.data };
  }

  return {
    getState: () => envelope('getState', githubGetStateResponseSchema),
    onStateChanged: (listener) => {
      const group = readGroup(host);
      const subscribe = group?.['onStateChanged'];
      if (group === undefined || typeof subscribe !== 'function') {
        return () => undefined;
      }
      try {
        const off = (subscribe as Method).call(group, (payload: unknown) => {
          const parsed = githubStateChangedEventSchema.safeParse(payload);
          if (parsed.success) listener(parsed.data);
        });
        return typeof off === 'function'
          ? () => {
              (off as Method)();
            }
          : () => undefined;
      } catch {
        return () => undefined;
      }
    },
    searchRepos: (req) => outcome('searchRepos', githubSearchReposResponseSchema, req),
    listMyRepos: (req) => outcome('listMyRepos', githubListMyReposResponseSchema, req),
    getRepo: (req) => outcome('getRepo', githubGetRepoResponseSchema, req),
    listBranches: (req) => outcome('listBranches', githubListBranchesResponseSchema, req),
    listDir: (req) => outcome('listDir', githubListDirResponseSchema, req),
    getFile: (req) => outcome('getFile', githubGetFileResponseSchema, req),
    getReadme: (req) => outcome('getReadme', githubGetReadmeResponseSchema, req),
    listWorkflows: (req) => outcome('listWorkflows', githubListWorkflowsResponseSchema, req),
    listRuns: (req) => outcome('listRuns', githubListRunsResponseSchema, req),
    openLink: (target) => outcome('openExternal', githubOpenExternalResponseSchema, target),
    cancel: async (requestId) => {
      await envelope('cancel', githubCancelResponseSchema, { requestId });
    },
    authStart: () => outcome('authStart', githubAuthStartResponseSchema),
    authCancel: () => envelope('authCancel', githubOkResponseSchema),
    signOut: () => envelope('signOut', githubOkResponseSchema),
  };
}
