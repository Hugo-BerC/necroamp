import { INERT_PLAYLIST_STORE } from '@renderer/stores/inert-stores';
import { usePlaylistStoreContext } from '@renderer/stores/playlist-store-context';
import { LivePlaylistView } from './live-playlist-view';
import { useLivePlaylist } from './use-live-playlist';

/** The playlist. Without a provided store the inert store is shown (empty, actions do nothing). */
export function PlaylistRegion() {
  const store = usePlaylistStoreContext();
  return <LivePlaylistView playlist={useLivePlaylist(store ?? INERT_PLAYLIST_STORE)} />;
}
