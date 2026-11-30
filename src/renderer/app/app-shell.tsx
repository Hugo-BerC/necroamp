import { useRef, useState, type ComponentType, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { SkinSummary } from '@shared/ipc';
import type { RegionId } from '@shared/skins';
import { EqualizerRegion } from '@renderer/features/equalizer';
import { GithubRegion } from '@renderer/features/github';
import {
  ArtworkRegion,
  PlayerMessage,
  SeekRegion,
  TrackInfoRegion,
  TransportRegion,
  VolumeRegion,
} from '@renderer/features/player';
import { PlaylistRegion } from '@renderer/features/playlist';
import { SkinPicker } from '@renderer/features/skins';
import { VisualizerRegion } from '@renderer/features/visualizer';
import { DecorLayers } from '@renderer/components/decor';
import { RegionBoundary } from '@renderer/components/region-boundary';
import { RegionFrame } from '@renderer/components/region-frame';
import { StatusText } from '@renderer/components/status-text';
import { SURFACE_CLASS, useSurface } from '@renderer/components/surface';
import type { AudioProcessing } from '@renderer/audio';
import type { AppInfoStore } from '@renderer/stores/app-info-store';
import { AudioProcessingProvider } from '@renderer/stores/audio-processing-context';
import type { EqStore } from '@renderer/stores/eq-store';
import { EqStoreProvider } from '@renderer/stores/eq-store-context';
import type { PlayerStore } from '@renderer/stores/player-store';
import { PlayerStoreProvider } from '@renderer/stores/player-store-context';
import type { PlaylistStore } from '@renderer/stores/playlist-store';
import { PlaylistStoreProvider } from '@renderer/stores/playlist-store-context';
import { INERT_PLAYLIST_STORE } from '@renderer/stores/inert-stores';
import { WindowChrome } from './chrome/window-chrome';
import type { MenuDef } from './chrome/window-menubar';
import { useWindowState } from './chrome/use-window-state';
import type { WindowPort } from './chrome/window-port';
import { LayoutEngine } from './skin/layout-engine';
import { useSkin } from './skin/skin-context';
import { SkinProvider } from './skin/skin-provider';
import { createSkinPort } from './skin/skin-port';
import { createSkinStore, type SkinStore } from './skin/skin-store';
import { STRINGS } from './strings/en';
import { useAppInfo } from './use-app-info';
import styles from './app-shell.module.css';

export interface AppShellProps {
  readonly appInfoStore: AppInfoStore;
  /**
   * The skin store. Created once in main.tsx; the Audio Engine never depends on it. Omit to
   * render Foundation only (tests, hosts without the skin bridge).
   */
  readonly skinStore?: SkinStore;
  /** Window bridge for the custom title bar. Omit in tests without a window. */
  readonly windowPort?: WindowPort;
  /** Omit to render the player with an inert store (tests, missing engine). */
  readonly playerStore?: PlayerStore;
  readonly playlistStore?: PlaylistStore;
  readonly eqStore?: EqStore;
  readonly audioProcessing?: AudioProcessing;
}

/** Shell status: bridge state, player messages and skin notices. */
function StatusRegion({
  appInfoStore,
  skinStore,
}: {
  readonly appInfoStore: AppInfoStore;
  readonly skinStore: SkinStore;
}) {
  const { status, data, failure } = useAppInfo(appInfoStore);
  const notice = useStore(skinStore, (s) => s.notice);
  const bridgeText =
    status === 'failed' && failure !== undefined
      ? `${STRINGS.bridgeStatus.failed}. ${STRINGS.bridgeFailure[failure]}`
      : STRINGS.bridgeStatus[status];
  const tone = status === 'failed' ? 'danger' : status === 'unavailable' ? 'warning' : 'neutral';
  return (
    <RegionFrame id="status" titleId="status-heading" heading={STRINGS.regions.status}>
      <div className={styles.status} data-slot="status">
        <span className={styles.statusItem} data-part="bridge-status">
          <StatusText tone={tone}>{bridgeText}</StatusText>
        </span>
        <span className={styles.statusItem} data-part="player-message">
          <PlayerMessage />
        </span>
        <span className={styles.statusItem} data-part="skin-notice">
          <StatusText tone={notice === null ? 'neutral' : 'warning'}>
            {notice?.text ?? ''}
          </StatusText>
        </span>
        {data === undefined ? null : (
          <span className={styles.version} data-part="app-version">
            {`${STRINGS.appName} ${data.version} · ${STRINGS.platforms[data.platform]}`}
          </span>
        )}
      </div>
    </RegionFrame>
  );
}

const REGION_COMPONENTS: Readonly<Record<Exclude<RegionId, 'status'>, ComponentType>> = {
  'track-info': TrackInfoRegion,
  artwork: ArtworkRegion,
  transport: TransportRegion,
  seek: SeekRegion,
  volume: VolumeRegion,
  visualization: VisualizerRegion,
  equalizer: EqualizerRegion,
  playlist: PlaylistRegion,
  github: GithubRegion,
};

/** Builds the in-app File and View menus. Every item runs the same action as the native menu. */
export function buildMenus(options: {
  readonly hasTracks: boolean;
  readonly skins: readonly SkinSummary[];
  readonly activeId: string;
  readonly onOpenFiles: () => void;
  readonly onOpenFolder: () => void;
  readonly onClear: () => void;
  readonly onSelectSkin: (id: string) => void;
  readonly onOpenPicker: () => void;
  readonly collapsed: boolean;
}): readonly MenuDef[] {
  const file: MenuDef = {
    id: 'file',
    label: STRINGS.menu.file,
    entries: [
      {
        kind: 'item',
        id: 'open-files',
        label: STRINGS.menu.openFiles,
        onSelect: options.onOpenFiles,
      },
      {
        kind: 'item',
        id: 'open-folder',
        label: STRINGS.menu.openFolder,
        onSelect: options.onOpenFolder,
      },
      { kind: 'separator', id: 'file-sep' },
      {
        kind: 'item',
        id: 'clear-playlist',
        label: STRINGS.menu.clearPlaylist,
        disabled: !options.hasTracks,
        onSelect: options.onClear,
      },
    ],
  };
  const view: MenuDef = {
    id: 'view',
    label: STRINGS.menu.view,
    entries: [
      { kind: 'label', id: 'skin-label', label: STRINGS.menu.skinsSubmenu },
      ...options.skins.map((skin) => ({
        kind: 'radio' as const,
        id: `skin-${skin.id}`,
        label: skin.name,
        checked: skin.id === options.activeId,
        disabled: skin.status !== 'ok',
        onSelect: () => {
          options.onSelectSkin(skin.id);
        },
      })),
      { kind: 'separator', id: 'view-sep' },
      {
        kind: 'item',
        id: 'open-skin-picker',
        label: STRINGS.menu.skins,
        onSelect: options.onOpenPicker,
      },
    ],
  };
  if (!options.collapsed) {
    return [file, view];
  }
  return [
    {
      id: 'menu',
      label: STRINGS.menu.menu,
      entries: [
        { kind: 'label', id: 'file-label', label: STRINGS.menu.file },
        ...file.entries,
        { kind: 'separator', id: 'menu-sep' },
        { kind: 'label', id: 'view-label', label: STRINGS.menu.view },
        ...view.entries.filter((entry) => entry.id !== 'skin-label'),
      ],
    },
  ];
}

interface SkinnedShellProps {
  readonly appInfoStore: AppInfoStore;
  readonly skinStore: SkinStore;
  readonly windowPort: WindowPort | null;
  readonly playlistStore?: PlaylistStore;
}

function SkinnedShell({ appInfoStore, skinStore, windowPort, playlistStore }: SkinnedShellProps) {
  const skin = useSkin();
  const windowState = useWindowState(windowPort);
  const skins = useStore(skinStore, (s) => s.skins);
  const activeId = useStore(skinStore, (s) => s.activeId);
  const pickerOpen = useStore(skinStore, (s) => s.pickerOpen);
  const ref = useRef<HTMLDivElement>(null);
  const surface = useSurface(ref, skin, 'app');
  const frameRef = useRef<HTMLDivElement>(null);
  const frame = useSurface(frameRef, skin, skin.manifest.window.frame);
  const hasTracks = useStore(playlistStore ?? INERT_PLAYLIST_STORE, (s) => s.items.length > 0);
  const menus = buildMenus({
    hasTracks,
    skins,
    activeId,
    collapsed: skin.manifest.window.titleBar.menu === 'collapsed',
    onOpenFiles: () => {
      void playlistStore?.getState().addFiles();
    },
    onOpenFolder: () => {
      void playlistStore?.getState().addFolder();
    },
    onClear: () => {
      void playlistStore?.getState().clearAndSave();
    },
    onSelectSkin: (id) => {
      void skinStore.getState().select(id);
    },
    onOpenPicker: () => {
      skinStore.getState().openPicker();
    },
  });
  return (
    <div
      ref={frameRef}
      className={`${styles.window} ${frame.key === null ? '' : SURFACE_CLASS}`}
      data-framed={frame.framed ? 'true' : undefined}
      data-part="window"
    >
      <WindowChrome
        state={windowState}
        menus={menus}
        onAction={(action) => {
          void windowPort?.run(action);
        }}
      />
      <div
        ref={ref}
        className={`${styles.shell} ${surface.key === null ? '' : SURFACE_CLASS}`}
        data-part="shell"
        data-framed={surface.framed ? 'true' : undefined}
      >
        <DecorLayers skin={skin} target="app" />
        <LayoutEngine
          renderRegion={(id) => {
            const Region = id === 'status' ? null : REGION_COMPONENTS[id];
            return (
              <RegionBoundary
                fallback={
                  <RegionFrame id={id} titleId={`${id}-heading`} heading={STRINGS.regions[id]}>
                    <p role="alert">{STRINGS.regionFailed}</p>
                  </RegionFrame>
                }
              >
                {Region === null ? (
                  <StatusRegion appInfoStore={appInfoStore} skinStore={skinStore} />
                ) : (
                  <Region />
                )}
              </RegionBoundary>
            );
          }}
        />
        {skin.manifest.window.resizeGrip ? (
          <span className={styles.grip} aria-hidden="true" data-part="resize-grip" />
        ) : null}
      </div>
      {pickerOpen ? (
        <SkinPicker
          store={skinStore}
          onClose={() => {
            skinStore.getState().closePicker();
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * The application shell. Audio-related providers wrap the skin provider, so switching or
 * falling back between skins never remounts the stores or the Audio Engine (contract section 10).
 */
export function AppShell({
  appInfoStore,
  skinStore: providedSkinStore,
  windowPort,
  playerStore,
  playlistStore,
  eqStore,
  audioProcessing,
}: AppShellProps) {
  const [fallbackSkinStore] = useState(() =>
    createSkinStore(createSkinPort({}), { foundationOnly: true }),
  );
  const skinStore = providedSkinStore ?? fallbackSkinStore;
  let tree: ReactNode = (
    <SkinProvider store={skinStore}>
      <SkinnedShell
        appInfoStore={appInfoStore}
        skinStore={skinStore}
        windowPort={windowPort ?? null}
        playlistStore={playlistStore}
      />
    </SkinProvider>
  );
  if (eqStore !== undefined) {
    tree = <EqStoreProvider store={eqStore}>{tree}</EqStoreProvider>;
  }
  if (audioProcessing !== undefined) {
    tree = <AudioProcessingProvider processing={audioProcessing}>{tree}</AudioProcessingProvider>;
  }
  if (playlistStore !== undefined) {
    tree = <PlaylistStoreProvider store={playlistStore}>{tree}</PlaylistStoreProvider>;
  }
  if (playerStore !== undefined) {
    tree = <PlayerStoreProvider store={playerStore}>{tree}</PlayerStoreProvider>;
  }
  return tree;
}
