import {
  Component,
  useEffect,
  useLayoutEffect,
  useRef,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { useStore } from 'zustand';
import { STRINGS } from '@renderer/app/strings/en';
import { applySkinVariables, clearSkinVariables, loadSkinFonts } from './apply-skin';
import { FOUNDATION_SKIN_ID } from './foundation-skin';
import { SkinContext, SkinStoreContext } from './skin-context';
import type { SkinStore } from './skin-store';
import styles from './skin-provider.module.css';

interface SkinBoundaryProps {
  /** Changing this key after a failure renders the children again. */
  readonly resetKey: string;
  readonly onError: () => void;
  readonly children: ReactNode;
}

interface SkinBoundaryState {
  readonly failedKey: string | null;
}

/**
 * Catches a render error inside the skinned subtree and asks for Foundation. It sits below the
 * audio providers, so a fallback never remounts or recreates the Audio Engine.
 */
class SkinBoundary extends Component<SkinBoundaryProps, SkinBoundaryState> {
  override state: SkinBoundaryState = { failedKey: null };

  static getDerivedStateFromError(): Partial<SkinBoundaryState> {
    return { failedKey: '' };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Not logged or shown: no payloads leave the renderer. The fallback is the handling.
    this.setState({ failedKey: this.props.resetKey });
    this.props.onError();
  }

  override componentDidUpdate(previous: SkinBoundaryProps): void {
    if (this.state.failedKey !== null && previous.resetKey !== this.props.resetKey) {
      this.setState({ failedKey: null });
    }
  }

  override render(): ReactNode {
    if (this.state.failedKey !== null) {
      return (
        <p role="alert" className={styles.failed}>
          {STRINGS.skins.renderFailed}
        </p>
      );
    }
    return this.props.children;
  }
}

export interface SkinProviderProps {
  readonly store: SkinStore;
  readonly children: ReactNode;
}

/**
 * Applies the active skin. Token custom properties go on the skin root through CSSOM, fonts are
 * loaded as `FontFace` objects, and the active skin is provided to every trusted component. The
 * children render only after the first skin resolution, so the wrong skin never flashes.
 */
export function SkinProvider({ store, children }: SkinProviderProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const applied = useRef<ReadonlySet<string>>(new Set());
  const status = useStore(store, (s) => s.status);
  const active = useStore(store, (s) => s.active);
  const activeId = useStore(store, (s) => s.activeId);
  const announcement = useStore(store, (s) => s.announcement);

  useEffect(() => {
    void store.getState().initialize();
  }, [store]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (root === null) {
      return;
    }
    applied.current = applySkinVariables(root, active, applied.current);
  }, [active]);

  useEffect(() => {
    let release: (() => void) | null = null;
    let cancelled = false;
    void loadSkinFonts(active).then((fonts) => {
      if (cancelled) {
        fonts.release();
      } else {
        release = fonts.release;
      }
    });
    return () => {
      cancelled = true;
      release?.();
    };
  }, [active]);

  useEffect(() => {
    const root = rootRef.current;
    return () => {
      if (root !== null) {
        clearSkinVariables(root, applied.current);
      }
    };
  }, []);

  return (
    <SkinStoreContext.Provider value={store}>
      <SkinContext.Provider value={active}>
        <div
          ref={rootRef}
          className={styles.root}
          data-skin={activeId}
          data-part="skin-root"
          data-skin-status={status}
        >
          <p className={styles.announcer} aria-live="polite" data-part="skin-announcer">
            {announcement}
          </p>
          {status === 'ready' ? (
            <SkinBoundary
              resetKey={activeId}
              onError={() => {
                if (store.getState().activeId !== FOUNDATION_SKIN_ID) {
                  store.getState().fallBackToFoundation('render-failed');
                }
              }}
            >
              {children}
            </SkinBoundary>
          ) : null}
        </div>
      </SkinContext.Provider>
    </SkinStoreContext.Provider>
  );
}
