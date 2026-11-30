import { createContext, createElement, useContext, type ReactNode } from 'react';
import type { WorkspaceStore } from './workspace-store';

const WorkspaceStoreContext = createContext<WorkspaceStore | null>(null);

export interface WorkspaceStoreProviderProps {
  readonly store: WorkspaceStore;
  readonly children: ReactNode;
}

export function WorkspaceStoreProvider({ store, children }: WorkspaceStoreProviderProps) {
  return createElement(WorkspaceStoreContext.Provider, { value: store }, children);
}

/** `null` outside the shell (isolated region tests). */
export function useWorkspaceStoreContext(): WorkspaceStore | null {
  return useContext(WorkspaceStoreContext);
}
