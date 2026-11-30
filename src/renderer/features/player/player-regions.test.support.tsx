import {
  ArtworkRegion,
  PlayerMessage,
  SeekRegion,
  TrackInfoRegion,
  TransportRegion,
  VolumeRegion,
} from './player-regions';

/** Test support only: every player region together, as the shell would place them. */
export function PlayerRegions() {
  return (
    <>
      <TrackInfoRegion />
      <ArtworkRegion />
      <TransportRegion />
      <SeekRegion />
      <VolumeRegion />
      <PlayerMessage />
    </>
  );
}
