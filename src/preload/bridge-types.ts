import type { GithubState } from '@shared/github';
import type { ActiveSkin, NecroampApi, WindowState } from '@shared/ipc';

/**
 * Bridge members for the Skin Engine and the frameless window chrome. They extend the shared
 * `NecroampApi` locally because `src/shared` is owned by the orchestrator. Methods resolve to
 * unknown; the renderer adapter parses with the shared response schemas.
 */
export interface SkinsBridge {
  readonly list: () => Promise<unknown>;
  readonly getActive: () => Promise<unknown>;
  readonly setActive: (request: { readonly skinId: string }) => Promise<unknown>;
  /** Payloads are validated against `skinsChangedEventSchema`. Returns an idempotent unsubscribe. */
  readonly onChanged: (listener: (event: ActiveSkin) => void) => () => void;
}

export interface WindowBridge {
  readonly minimize: () => Promise<unknown>;
  readonly toggleMaximize: () => Promise<unknown>;
  readonly close: () => Promise<unknown>;
  readonly getState: () => Promise<unknown>;
  /** Payloads are validated against `windowStateChangedEventSchema`. */
  readonly onStateChanged: (listener: (state: WindowState) => void) => () => void;
}

/**
 * Optional NecroGit group. Every method takes one structured request (never a URL to fetch) and
 * resolves to unknown; the renderer adapter parses with the shared github*ResponseSchema. No method
 * accepts or returns a token.
 */
export interface GithubBridge {
  readonly getState: () => Promise<unknown>;
  readonly searchRepos: (request: unknown) => Promise<unknown>;
  readonly getRepo: (request: unknown) => Promise<unknown>;
  readonly listBranches: (request: unknown) => Promise<unknown>;
  readonly listDir: (request: unknown) => Promise<unknown>;
  readonly getFile: (request: unknown) => Promise<unknown>;
  readonly getReadme: (request: unknown) => Promise<unknown>;
  readonly listWorkflows: (request: unknown) => Promise<unknown>;
  readonly listRuns: (request: unknown) => Promise<unknown>;
  readonly listMyRepos: (request: unknown) => Promise<unknown>;
  readonly openExternal: (request: unknown) => Promise<unknown>;
  readonly cancel: (request: unknown) => Promise<unknown>;
  readonly authStart: () => Promise<unknown>;
  readonly authCancel: () => Promise<unknown>;
  readonly signOut: () => Promise<unknown>;
  /** Payloads are validated against githubStateChangedEventSchema. Returns an idempotent unsubscribe. */
  readonly onStateChanged: (listener: (state: GithubState) => void) => () => void;
}

export type NecroampBridge = NecroampApi & {
  readonly github: GithubBridge;
  readonly skins: SkinsBridge;
  readonly window: WindowBridge;
};
