import { useEffect, useState } from 'react';
import type { WindowState } from '@shared/ipc';
import type { WindowPort } from './window-port';

/** Assumed until main reports: a restored, focused window on a non-macOS platform. */
export const DEFAULT_WINDOW_STATE: WindowState = {
  maximized: false,
  fullScreen: false,
  focused: true,
  platform: 'win32',
};

/** Live window state from main. Falls back to the default when the bridge is missing. */
export function useWindowState(port: WindowPort | null): WindowState {
  const [state, setState] = useState<WindowState>(DEFAULT_WINDOW_STATE);
  useEffect(() => {
    if (port === null) {
      return;
    }
    let active = true;
    let pushed = false;
    const unsubscribe = port.onStateChanged((next) => {
      if (active) {
        pushed = true;
        setState(next);
      }
    });
    void port.getState().then((initial) => {
      if (active && !pushed && initial !== null) {
        setState(initial);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [port]);
  return state;
}
