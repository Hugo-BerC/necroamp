import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppShell } from '@renderer/app/app-shell';
import { createDomAudioEngine } from '@renderer/audio';
import {
  createLibraryClient,
  createMenuClient,
  createNecroampClient,
  createPlaylistClient,
} from '@renderer/app/bridge/necroamp-client';
import { createGithubClient } from '@renderer/app/bridge/github-client';
import { connectNativeMenu } from '@renderer/app/bridge/native-menu';
import { createWindowPort } from '@renderer/app/chrome/window-port';
import { createSkinPort } from '@renderer/app/skin/skin-port';
import { createSkinStore } from '@renderer/app/skin/skin-store';
import { createAppInfoStore } from '@renderer/stores/app-info-store';
import { createEqStore } from '@renderer/stores/eq-store';
import { createNecrogitStore } from '@renderer/stores/necrogit-store';
import { createPlayerPort } from '@renderer/stores/player-port';
import { createPlayerStore } from '@renderer/stores/player-store';
import { createPlaylistStore } from '@renderer/stores/playlist-store';
import { createWorkspaceStore } from '@renderer/stores/workspace-store';
import '@renderer/app/styles/tokens.css';
import '@renderer/app/styles/global.css';

const container = document.getElementById('root');
if (container === null) {
  throw new Error('Missing #root element.');
}

// The store is created here and injected, never a module-level singleton (R10.1).
const appInfoStore = createAppInfoStore(createNecroampClient(window));

const libraryClient = createLibraryClient(window);
const audioEngine = createDomAudioEngine();
const playerStore = createPlayerStore(audioEngine, libraryClient);
// Settings persistence for the equalizer waits for the settings IPC contract (Block C1/C2).
const eqStore = createEqStore(audioEngine.processing);
const playlistStore = createPlaylistStore(
  createPlayerPort(playerStore),
  libraryClient,
  createPlaylistClient(window),
);
// Presentation only: the skin store never touches the engine or the audio stores.
const skinStore = createSkinStore(createSkinPort(window));
const windowPort = createWindowPort(window);
// NecroGit is optional and read-only. Its stores never touch the engine or the audio stores.
const workspaceStore = createWorkspaceStore();
const necrogitStore = createNecrogitStore(createGithubClient(window));
void necrogitStore.getState().init();
// Subscribe once for the app lifetime; the disposer runs on pagehide.
const disconnectMenu = connectNativeMenu(createMenuClient(window), playlistStore, () => {
  skinStore.getState().openPicker();
});
void playlistStore.getState().load();
// Release the media element and listeners when the window goes away.
window.addEventListener('pagehide', () => {
  disconnectMenu();
  skinStore.getState().dispose();
  necrogitStore.getState().dispose();
  void playlistStore.getState().flush();
  playlistStore.getState().dispose();
  playerStore.getState().dispose();
});

createRoot(container).render(
  <StrictMode>
    <AppShell
      appInfoStore={appInfoStore}
      skinStore={skinStore}
      windowPort={windowPort}
      playerStore={playerStore}
      playlistStore={playlistStore}
      eqStore={eqStore}
      audioProcessing={audioEngine.processing}
      necrogitStore={necrogitStore}
      workspaceStore={workspaceStore}
    />
  </StrictMode>,
);
