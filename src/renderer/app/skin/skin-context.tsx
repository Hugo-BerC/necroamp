import { createContext, useContext } from 'react';
import type { ResolvedSkin } from '@shared/skins';
import { FOUNDATION_RESOLVED } from './foundation-skin';
import type { SkinStore } from './skin-store';

/** The skin currently on screen. Defaults to Foundation so components render without a provider. */
export const SkinContext = createContext<ResolvedSkin>(FOUNDATION_RESOLVED);

export const SkinStoreContext = createContext<SkinStore | null>(null);

export function useSkin(): ResolvedSkin {
  return useContext(SkinContext);
}

export function useSkinStoreContext(): SkinStore | null {
  return useContext(SkinStoreContext);
}
