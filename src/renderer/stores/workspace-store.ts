import { createStore, type StoreApi } from 'zustand';

/** Which view fills the shell. The player grid stays mounted in both modes (ADR 0014). */
export type WorkspaceMode = 'player' | 'necrogit';

export interface WorkspaceState {
  readonly mode: WorkspaceMode;
  readonly open: () => void;
  readonly close: () => void;
  readonly toggle: () => void;
}

export type WorkspaceStore = StoreApi<WorkspaceState>;

/**
 * App-level view mode. It holds no audio, skin or GitHub data, so toggling it can never touch
 * playback, and a skin change never resets it.
 */
export function createWorkspaceStore(initial: WorkspaceMode = 'player'): WorkspaceStore {
  return createStore<WorkspaceState>()((set) => ({
    mode: initial,
    open: () => {
      set({ mode: 'necrogit' });
    },
    close: () => {
      set({ mode: 'player' });
    },
    toggle: () => {
      set((state) => ({ mode: state.mode === 'necrogit' ? 'player' : 'necrogit' }));
    },
  }));
}
