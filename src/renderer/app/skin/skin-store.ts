import { createStore, type StoreApi } from 'zustand';
import type { ActiveSkin, SkinSummary } from '@shared/ipc';
import type { ResolvedSkin } from '@shared/skins';
import { STRINGS } from '@renderer/app/strings/en';
import { FOUNDATION_RESOLVED, FOUNDATION_SKIN_ID } from './foundation-skin';
import { findSkinProblems } from './skin-check';
import type { SkinPort, SkinPortFailure } from './skin-port';

/** Bootstrap budget: a slow or missing bridge must not block the first paint (contract section 11). */
export const SKIN_BOOT_TIMEOUT_MS = 1500;

export type SkinFallbackReason =
  'none-selected' | 'missing' | 'invalid' | 'incompatible' | 'load-failed' | 'render-failed';

export type SkinNoticeCode =
  'fallback' | 'not-persisted' | 'unknown-skin' | 'invalid' | 'incompatible' | 'bridge';

export interface SkinNotice {
  readonly code: SkinNoticeCode;
  readonly text: string;
}

export interface SkinState {
  readonly status: 'loading' | 'ready';
  /** The skin the shell renders. Always passes `findSkinProblems`. */
  readonly active: ResolvedSkin;
  readonly activeId: string;
  readonly fallbackReason: SkinFallbackReason | null;
  readonly skins: readonly SkinSummary[];
  readonly listFailed: boolean;
  /** True while a `setActive` request is in flight. */
  readonly switching: boolean;
  /** Polite live-region text for the last successful switch. */
  readonly announcement: string;
  readonly notice: SkinNotice | null;
  /** Whether the skin picker dialog is open. */
  readonly pickerOpen: boolean;
  readonly openPicker: () => void;
  readonly closePicker: () => void;
  readonly initialize: () => Promise<void>;
  readonly refreshList: () => Promise<void>;
  readonly select: (skinId: string) => Promise<void>;
  /** Applies a push from main (native View menu). */
  readonly applyExternal: (active: ActiveSkin) => void;
  /** Used by the render error boundary. The stored preference is not changed. */
  readonly fallBackToFoundation: (reason: SkinFallbackReason) => void;
  readonly dispose: () => void;
}

export type SkinStore = StoreApi<SkinState>;

function bridgeText(reason: SkinPortFailure): string {
  return STRINGS.skins.bridgeFailure[reason];
}

/**
 * Chooses what to render for a skin received from main. The embedded Foundation constant is used
 * for the `foundation` id, so Foundation never depends on received data. Anything that fails the
 * receiver-side check falls back to Foundation.
 */
export function acceptSkin(active: ActiveSkin): {
  readonly skin: ResolvedSkin;
  readonly id: string;
  readonly invalid: boolean;
} {
  if (active.activeId === FOUNDATION_SKIN_ID || active.skin.manifest.id === FOUNDATION_SKIN_ID) {
    return { skin: FOUNDATION_RESOLVED, id: FOUNDATION_SKIN_ID, invalid: false };
  }
  if (
    active.skin.manifest.id !== active.activeId ||
    findSkinProblems(active.skin.manifest).length > 0
  ) {
    return { skin: FOUNDATION_RESOLVED, id: FOUNDATION_SKIN_ID, invalid: true };
  }
  return { skin: active.skin, id: active.activeId, invalid: false };
}

export interface SkinStoreOptions {
  /** Start ready with Foundation and never ask the bridge (tests, hosts without skins). */
  readonly foundationOnly?: boolean;
}

export function createSkinStore(port: SkinPort, options: SkinStoreOptions = {}): SkinStore {
  let unsubscribe: (() => void) | null = null;
  let disposed = false;
  let switchGeneration = 0;

  const store = createStore<SkinState>()((set, get) => {
    const show = (active: ActiveSkin, announce: boolean): void => {
      const accepted = acceptSkin(active);
      const fallbackReason: SkinFallbackReason | null = accepted.invalid
        ? 'invalid'
        : (active.fallbackReason ?? null);
      const fellBack = accepted.id !== active.requestedId && active.requestedId !== null;
      set({
        status: 'ready',
        active: accepted.skin,
        activeId: accepted.id,
        fallbackReason,
        announcement: announce ? STRINGS.skins.changedTo(accepted.skin.manifest.name) : '',
        notice:
          fellBack || accepted.invalid
            ? { code: 'fallback', text: STRINGS.skins.fallbackNotice }
            : null,
      });
    };

    const refreshList = async (): Promise<void> => {
      const result = await port.list();
      if (disposed) {
        return;
      }
      if (result.ok) {
        set({ skins: result.data.skins, listFailed: false });
      } else {
        set({ listFailed: true });
      }
    };

    return {
      status: options.foundationOnly === true ? 'ready' : 'loading',
      active: FOUNDATION_RESOLVED,
      activeId: FOUNDATION_SKIN_ID,
      fallbackReason: null,
      skins: [],
      listFailed: false,
      switching: false,
      announcement: '',
      notice: null,
      pickerOpen: false,
      openPicker: () => {
        set({ pickerOpen: true });
      },
      closePicker: () => {
        set({ pickerOpen: false });
      },
      refreshList,
      initialize: async () => {
        if (get().status === 'ready') {
          return;
        }
        unsubscribe?.();
        unsubscribe = port.onChanged((active) => {
          if (!disposed) {
            show(active, true);
            void refreshList();
          }
        });
        let timer: ReturnType<typeof setTimeout> | undefined;
        const timeout = new Promise<'timeout'>((resolve) => {
          timer = setTimeout(() => {
            resolve('timeout');
          }, SKIN_BOOT_TIMEOUT_MS);
        });
        const outcome = await Promise.race([port.getActive(), timeout]);
        clearTimeout(timer);
        if (disposed || get().status === 'ready') {
          return;
        }
        if (outcome === 'timeout' || !outcome.ok) {
          set({
            status: 'ready',
            active: FOUNDATION_RESOLVED,
            activeId: FOUNDATION_SKIN_ID,
            fallbackReason: 'load-failed',
            notice: {
              code: 'bridge',
              text: outcome === 'timeout' ? STRINGS.skins.bootTimeout : bridgeText(outcome.reason),
            },
          });
          return;
        }
        show(outcome.data, false);
        void refreshList();
      },
      select: async (skinId) => {
        if (get().switching || skinId === get().activeId) {
          return;
        }
        const generation = (switchGeneration += 1);
        set({ switching: true, notice: null });
        const result = await port.setActive(skinId);
        if (disposed || generation !== switchGeneration) {
          return;
        }
        set({ switching: false });
        if (!result.ok) {
          set({ notice: { code: 'bridge', text: bridgeText(result.reason) } });
          return;
        }
        if (!result.data.applied) {
          const reason = result.data.reason;
          set({
            notice: {
              code: reason === 'unknown-skin' ? 'unknown-skin' : reason,
              text: STRINGS.skins.refused[reason],
            },
          });
          void refreshList();
          return;
        }
        show(result.data.active, true);
        if (!result.data.persisted) {
          set({ notice: { code: 'not-persisted', text: STRINGS.skins.notPersisted } });
        }
        void refreshList();
      },
      applyExternal: (active) => {
        show(active, true);
      },
      fallBackToFoundation: (reason) => {
        set({
          active: FOUNDATION_RESOLVED,
          activeId: FOUNDATION_SKIN_ID,
          fallbackReason: reason,
          notice: { code: 'fallback', text: STRINGS.skins.renderFailed },
        });
      },
      dispose: () => {
        disposed = true;
        unsubscribe?.();
        unsubscribe = null;
      },
    };
  });
  return store;
}
