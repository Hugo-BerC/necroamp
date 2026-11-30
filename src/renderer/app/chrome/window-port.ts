import type { WindowState } from '@shared/ipc';

export type WindowAction = 'minimize' | 'toggleMaximize' | 'close';

/** What the window chrome needs from the bridge. Tests pass a fake. */
export interface WindowPort {
  /** Resolves `false` on any failure. The window is resolved in main from the sender, never here. */
  readonly run: (action: WindowAction) => Promise<boolean>;
  readonly getState: () => Promise<WindowState | null>;
  /** Returns an idempotent unsubscribe. Invalid payloads are dropped. */
  readonly onStateChanged: (listener: (state: WindowState) => void) => () => void;
}

/** Implemented in the single bridge adapter module (R4.9). */
export { createWindowPort } from '@renderer/app/bridge/necroamp-client';
