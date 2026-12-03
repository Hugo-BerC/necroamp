import { createStore } from 'zustand';
import { DEFAULT_EQ_SETTINGS } from '@shared/audio/eq';
import { INITIAL_PLAYBACK_STATE } from '@shared/audio/playback-state';
import type { EqState, EqStore } from './eq-store';
import type { PlayerState, PlayerStore } from './player-store';
import type { PlaylistState, PlaylistStore } from './playlist-store';
import { emptyPlaylist } from './playlist-ops';

const none = (): void => undefined;
const noneAsync = (): Promise<void> => Promise.resolve();

/**
 * Stores whose actions do nothing. Regions read them when the shell is rendered without a real
 * store (component tests, a missing engine), so every region keeps the same hooks and markup.
 */
export const INERT_PLAYER_STORE: PlayerStore = createStore<PlayerState>()(() => ({
  playback: INITIAL_PLAYBACK_STATE,
  track: null,
  openFailure: null,
  lastOutcome: null,
  open: noneAsync,
  playTrack: noneAsync,
  loadTrack: none,
  unload: none,
  play: noneAsync,
  pause: none,
  stop: none,
  seek: none,
  setVolume: none,
  toggleMute: none,
  dispose: none,
}));

const EMPTY = emptyPlaylist();

export const INERT_PLAYLIST_STORE: PlaylistStore = createStore<PlaylistState>()(() => ({
  items: [],
  current: EMPTY.current,
  shuffle: false,
  repeat: 'off',
  loadStatus: 'ready',
  notice: null,
  addFiles: noneAsync,
  addFolder: noneAsync,
  addDemo: noneAsync,
  clearAndSave: noneAsync,
  playIndex: noneAsync,
  next: noneAsync,
  previous: noneAsync,
  move: none,
  remove: none,
  clear: none,
  toggleShuffle: none,
  cycleRepeat: none,
  load: noneAsync,
  flush: noneAsync,
  dismissNotice: none,
  dispose: none,
}));

export const INERT_EQ_STORE: EqStore = createStore<EqState>()(() => ({
  settings: DEFAULT_EQ_SETTINGS,
  setBand: none,
  setPreamp: none,
  setBypass: none,
  applyPreset: none,
  hydrate: noneAsync,
}));
