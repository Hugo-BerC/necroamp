import type { ActiveSkin, SkinSummary } from '@shared/ipc';

export type SkinPortFailure = 'unavailable' | 'rejected' | 'invalid-response' | 'ipc-error';

export type SkinPortResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly reason: SkinPortFailure };

export interface SkinList {
  readonly skins: readonly SkinSummary[];
  readonly activeId: string;
}

export type SetActiveOutcome =
  | { readonly applied: true; readonly active: ActiveSkin; readonly persisted: boolean }
  | { readonly applied: false; readonly reason: 'unknown-skin' | 'invalid' | 'incompatible' };

/** What the skin store needs from the bridge. Tests pass a fake. */
export interface SkinPort {
  readonly getActive: () => Promise<SkinPortResult<ActiveSkin>>;
  readonly list: () => Promise<SkinPortResult<SkinList>>;
  readonly setActive: (skinId: string) => Promise<SkinPortResult<SetActiveOutcome>>;
  /** Returns an idempotent unsubscribe. Invalid payloads are dropped before the listener runs. */
  readonly onChanged: (listener: (active: ActiveSkin) => void) => () => void;
}

/** Implemented in the single bridge adapter module (R4.9). */
export { createSkinPort } from '@renderer/app/bridge/necroamp-client';
