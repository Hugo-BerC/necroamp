import { useRef } from 'react';
import type { WindowState } from '@shared/ipc';
import { useSkin } from '@renderer/app/skin/skin-context';
import { buttonStyleOf } from '@renderer/app/skin/skin-parts';
import { STRINGS } from '@renderer/app/strings/en';
import { GraphicButton } from '@renderer/components/button';
import { SURFACE_CLASS, useSurface } from '@renderer/components/surface';
import { useCssVars } from '@renderer/components/use-css-vars';
import { WindowMenubar, type MenuDef } from './window-menubar';
import type { WindowAction } from './window-port';
import styles from './window-chrome.module.css';

export interface WindowChromeProps {
  readonly state: WindowState;
  readonly menus: readonly MenuDef[];
  readonly onAction: (action: WindowAction) => void;
}

/**
 * Custom title bar for the frameless window: a drag region with the app title, the in-app menu
 * bar (Windows and Linux) and minimize, maximize or restore, and close. On macOS the native
 * traffic lights stay and the app menu is the native one, so only the title is drawn.
 */
export function WindowChrome({ state, menus, onAction }: WindowChromeProps) {
  const skin = useSkin();
  const bar = skin.manifest.window.titleBar;
  const ref = useRef<HTMLElement>(null);
  const surface = useSurface(ref, skin, bar.surface);
  useCssVars(ref, { '--na-titlebar-height': `${bar.height}px` });
  const mac = state.platform === 'darwin';
  const button = buttonStyleOf(skin, bar.buttonStyle);
  const icons = skin.manifest.icons;
  const maximizeIcon = state.maximized ? 'restore' : 'maximize';
  const controls = mac ? null : (
    <div
      className={styles.controls}
      role="group"
      aria-label={STRINGS.window.controls}
      data-part="window-controls"
    >
      <GraphicButton
        look={button}
        assetUrls={skin.assetUrls}
        label={STRINGS.window.minimize}
        icon="minimize"
        iconAsset={icons.minimize}
        part="window-minimize"
        onActivate={() => {
          onAction('minimize');
        }}
      />
      <GraphicButton
        look={button}
        assetUrls={skin.assetUrls}
        label={state.maximized ? STRINGS.window.restore : STRINGS.window.maximize}
        icon={maximizeIcon}
        iconAsset={icons[maximizeIcon]}
        part="window-maximize"
        onActivate={() => {
          onAction('toggleMaximize');
        }}
      />
      <GraphicButton
        look={button}
        assetUrls={skin.assetUrls}
        label={STRINGS.window.close}
        icon="close"
        iconAsset={icons.close}
        part="window-close"
        onActivate={() => {
          onAction('close');
        }}
      />
    </div>
  );
  return (
    <header
      ref={ref}
      className={`${styles.titleBar} ${surface.key === null ? '' : SURFACE_CLASS}`}
      data-slot="title-bar"
      data-part="title-bar"
      data-align={bar.align}
      data-controls-side={mac ? 'end' : bar.controlsSide}
      data-platform={state.platform}
      data-focused={state.focused ? 'true' : 'false'}
      data-framed={surface.framed ? 'true' : undefined}
    >
      {mac ? <span className={styles.macSpacer} aria-hidden="true" /> : null}
      {mac ? null : (
        <div className={styles.menu}>
          <WindowMenubar label={STRINGS.menu.bar} menus={menus} />
        </div>
      )}
      <h1 className={styles.title} data-visible={bar.titleVisible ? 'true' : 'false'}>
        {STRINGS.appName}
      </h1>
      {controls}
    </header>
  );
}
