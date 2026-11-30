import { createContext, createElement, useContext, type ReactNode } from 'react';
import type { NecrogitStore } from './necrogit-store';

const NecrogitStoreContext = createContext<NecrogitStore | null>(null);

export interface NecrogitStoreProviderProps {
  readonly store: NecrogitStore;
  readonly children: ReactNode;
}

export function NecrogitStoreProvider({ store, children }: NecrogitStoreProviderProps) {
  return createElement(NecrogitStoreContext.Provider, { value: store }, children);
}

/** `null` outside the shell (isolated region tests). */
export function useNecrogitStoreContext(): NecrogitStore | null {
  return useContext(NecrogitStoreContext);
}
