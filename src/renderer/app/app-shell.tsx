import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { SkinSummary } from '@shared/ipc';
import type { RegionId } from '@shared/skins';
import { EqualizerRegion } from '@renderer/features/equalizer';
import { GITHUB_OPEN_ID, GithubRegion, NecrogitWorkspace } from '@renderer/features/github';
import {
  ArtworkRegion,
  MiniPlayer,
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
import { createNecrogitStore, type NecrogitStore } from '@renderer/stores/necrogit-store';
import { NecrogitStoreProvider } from '@renderer/stores/necrogit-store-context';
import { createWorkspaceStore, type WorkspaceStore } from '@renderer/stores/workspace-store';
import { WorkspaceStoreProvider } from '@renderer/stores/workspace-store-context';
import { createGithubClient } from './bridge/github-client';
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
  /** NecroGit state. Created once in main.tsx. Omit for a store with an unavailable bridge (tests). */
  readonly necrogitStore?: NecrogitStore;
  /** Which view fills the shell. Omit to create one (tests). */
  readonly workspaceStore?: WorkspaceStore;
}

/**
 * Shell-level launcher. No bundled skin layout places the github region, but every layout places
 * the status region, so this button is always reachable (ADR 0014 item 1, as built).
 */
const NECROGIT_TOGGLE_ID = 'necrogit-toggle';

/** Shell status: bridge state, player messages and skin notices. */
function StatusRegion({
  appInfoStore,
  skinStore,
  workspaceStore,
}: {
  readonly appInfoStore: AppInfoStore;
  readonly skinStore: SkinStore;
  readonly workspaceStore: WorkspaceStore;
}) {
  const { status, data, failure } = useAppInfo(appInfoStore);
  const mode = useStore(workspaceStore, (s) => s.mode);
  const notice = useStore(skinStore, (s) => s.notice);
  const bridgeText =
    status === 'failed' && failure !== undefined
      ? `${STRINGS.bridgeStatus.failed}. ${STRINGS.bridgeFailure[failure]}`
      : STRINGS.bridgeStatus[status];
  const tone = status === 'failed' ? 'danger' : status === 'unavailable' ? 'warning' : 'neutral';
  return (
    <RegionFrame id="status" titleId="status-heading" heading={STRINGS.regions.status}>
      <div className={styles.status} data-slot="status">
        <button
          id={NECROGIT_TOGGLE_ID}
          type="button"
          className={styles.statusToggle}
          data-part="necrogit-toggle"
          aria-pressed={mode === 'necrogit'}
          aria-keyshortcuts="Control+Shift+G Meta+Shift+G"
          title={STRINGS.necrogit.shortcut}
          onClick={() => {
            workspaceStore.getState().toggle();
          }}
        >
          {STRINGS.necrogit.name}
        </button>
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
  readonly onLoadDemo: () => void;
  readonly onClear: () => void;
  readonly onSelectSkin: (id: string) => void;
  readonly onOpenPicker: () => void;
  readonly collapsed: boolean;
  /** Adds View > NecroGit workspace. Omitted in tests without the workspace. */
  readonly onToggleNecrogit?: () => void;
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
      {
        kind: 'item',
        id: 'load-demo-music',
        label: STRINGS.menu.loadDemoMusic,
        onSelect: options.onLoadDemo,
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
      ...(options.onToggleNecrogit === undefined
        ? []
        : [
            {
              kind: 'item' as const,
              id: 'toggle-necrogit',
              label: STRINGS.menu.necrogit,
              onSelect: options.onToggleNecrogit,
            },
          ]),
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
  readonly workspaceStore: WorkspaceStore;
}

function SkinnedShell({
  appInfoStore,
  skinStore,
  windowPort,
  playlistStore,
  workspaceStore,
}: SkinnedShellProps) {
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
  const mode = useStore(workspaceStore, (s) => s.mode);
  const previousMode = useRef(mode);

  // Ctrl+Shift+G (Cmd+Shift+G on macOS) toggles the workspace. Playback is never touched.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'g') {
        event.preventDefault();
        workspaceStore.getState().toggle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [workspaceStore]);

  // Focus returns to the launcher button when the workspace closes.
  useEffect(() => {
    if (previousMode.current === 'necrogit' && mode === 'player') {
      (
        document.getElementById(GITHUB_OPEN_ID) ?? document.getElementById(NECROGIT_TOGGLE_ID)
      )?.focus();
    }
    previousMode.current = mode;
  }, [mode]);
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
    onLoadDemo: () => {
      void playlistStore?.getState().addDemo();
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
    onToggleNecrogit: () => {
      workspaceStore.getState().toggle();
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
        data-workspace={mode}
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
                  <StatusRegion
                    appInfoStore={appInfoStore}
                    skinStore={skinStore}
                    workspaceStore={workspaceStore}
                  />
                ) : (
                  <Region />
                )}
              </RegionBoundary>
            );
          }}
        />
        {mode === 'necrogit' ? (
          <>
            <NecrogitWorkspace />
            <MiniPlayer />
          </>
        ) : null}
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
  necrogitStore: providedNecrogitStore,
  workspaceStore: providedWorkspaceStore,
}: AppShellProps) {
  const [fallbackSkinStore] = useState(() =>
    createSkinStore(createSkinPort({}), { foundationOnly: true }),
  );
  const [fallbackWorkspaceStore] = useState(() => createWorkspaceStore());
  const [fallbackNecrogitStore] = useState(() => createNecrogitStore(createGithubClient({})));
  const skinStore = providedSkinStore ?? fallbackSkinStore;
  const workspaceStore = providedWorkspaceStore ?? fallbackWorkspaceStore;
  const necrogitStore = providedNecrogitStore ?? fallbackNecrogitStore;
  let tree: ReactNode = (
    <SkinProvider store={skinStore}>
      <SkinnedShell
        appInfoStore={appInfoStore}
        skinStore={skinStore}
        windowPort={windowPort ?? null}
        playlistStore={playlistStore}
        workspaceStore={workspaceStore}
      />
    </SkinProvider>
  );
  // NecroGit and workspace state sit above the skin provider, so a skin change keeps both.
  tree = (
    <WorkspaceStoreProvider store={workspaceStore}>
      <NecrogitStoreProvider store={necrogitStore}>{tree}</NecrogitStoreProvider>
    </WorkspaceStoreProvider>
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
