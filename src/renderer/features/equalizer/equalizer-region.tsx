import { INERT_EQ_STORE } from '@renderer/stores/inert-stores';
import { useEqStoreContext } from '@renderer/stores/eq-store-context';
import { LiveEqualizerView } from './live-equalizer-view';
import { useLiveEqualizer } from './use-live-equalizer';

/** The equalizer. Without a provided store the inert store is shown (controls do nothing). */
export function EqualizerRegion() {
  const store = useEqStoreContext();
  return <LiveEqualizerView eq={useLiveEqualizer(store ?? INERT_EQ_STORE)} />;
}
