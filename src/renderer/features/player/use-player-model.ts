import { INERT_PLAYER_STORE } from '@renderer/stores/inert-stores';
import { usePlayerStoreContext } from '@renderer/stores/player-store-context';
import { usePlaylistStoreContext } from '@renderer/stores/playlist-store-context';
import { useLivePlayer, type LivePlayer } from './use-live-player';

/**
 * The player model every player region reads. Without a provided store the inert store is used,
 * so the regions render the same markup with every control unavailable.
 */
export function usePlayerModel(): LivePlayer & { readonly live: boolean } {
  const store = usePlayerStoreContext();
  const playlist = usePlaylistStoreContext();
  const player = useLivePlayer(store ?? INERT_PLAYER_STORE, playlist);
  return { ...player, live: store !== null };
}
