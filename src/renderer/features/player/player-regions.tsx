import { useRef } from 'react';
import { useStore } from 'zustand';
import { STRINGS } from '@renderer/app/strings/en';
import { useSkin } from '@renderer/app/skin/skin-context';
import {
  buttonStyleOf,
  controlOf,
  displayStyleOf,
  sliderStyleOf,
} from '@renderer/app/skin/skin-parts';
import { Artwork } from '@renderer/components/artwork';
import { GraphicButton } from '@renderer/components/button';
import { Display } from '@renderer/components/display';
import type { GlyphId } from '@renderer/components/icon';
import { Knob } from '@renderer/components/knob';
import { RegionFrame } from '@renderer/components/region-frame';
import { Slider } from '@renderer/components/slider';
import { StatusText } from '@renderer/components/status-text';
import { TrackInfo } from '@renderer/components/track-info';
import { useCssVars } from '@renderer/components/use-css-vars';
import { INERT_PLAYLIST_STORE } from '@renderer/stores/inert-stores';
import { usePlaylistStoreContext } from '@renderer/stores/playlist-store-context';
import type { IconId } from '@shared/skins';
import { usePlayerModel } from './use-player-model';
import type { TransportControlId } from './use-live-player';
import styles from './player-regions.module.css';

const NOTE_ID = 'player-playlist-note';

const TRANSPORT_ICONS: Readonly<Record<TransportControlId, GlyphId>> = {
  previous: 'previous',
  play: 'play',
  pause: 'pause',
  stop: 'stop',
  next: 'next',
};

/** Title, artist and album in the skin's track-info variant. */
export function TrackInfoRegion() {
  const skin = useSkin();
  const player = usePlayerModel();
  const slot = skin.manifest.components.trackInfo;
  return (
    <RegionFrame
      id="track-info"
      titleId="track-info-heading"
      heading={STRINGS.regions['track-info']}
    >
      <div className={styles.trackInfo} data-slot="track-info" data-variant={slot.variant}>
        <TrackInfo
          variant={slot.variant}
          display={displayStyleOf(skin, slot.display)}
          title={player.title}
          artist={player.artist}
          album={player.album}
          showAlbum={slot.showAlbum}
          labels={{
            group: STRINGS.player.nowPlaying,
            title: STRINGS.player.titleLabel,
            artist: STRINGS.player.artistLabel,
            album: STRINGS.player.albumLabel,
          }}
        />
      </div>
    </RegionFrame>
  );
}

/** Album artwork of the current track in the skin's frame variant. */
export function ArtworkRegion() {
  const skin = useSkin();
  const player = usePlayerModel();
  const slot = skin.manifest.components.artwork;
  const placeholderKey = slot.placeholder;
  const placeholderUrl = placeholderKey === undefined ? undefined : skin.assetUrls[placeholderKey];
  return (
    <RegionFrame id="artwork" titleId="artwork-heading" heading={STRINGS.regions.artwork}>
      <div className={styles.artwork} data-slot="artwork" data-variant={slot.variant}>
        <Artwork
          url={player.artworkUrl}
          alt={STRINGS.player.artworkAlt(player.title)}
          part="now-playing-artwork"
          variant={slot.variant}
          frame={slot.frame}
          placeholderUrl={placeholderUrl}
          fill
        />
      </div>
    </RegionFrame>
  );
}

function iconAsset(
  icons: Readonly<Partial<Record<IconId, string>>>,
  id: GlyphId,
): string | undefined {
  return id === 'up' || id === 'down' || id === 'folder' ? undefined : icons[id];
}

/** Previous, Play or Pause, Stop, Next, Open, Shuffle and Repeat as graphical buttons. */
export function TransportRegion() {
  const skin = useSkin();
  const player = usePlayerModel();
  const playlistContext = usePlaylistStoreContext();
  const playlist = playlistContext ?? INERT_PLAYLIST_STORE;
  const shuffle = useStore(playlist, (s) => s.shuffle);
  const repeat = useStore(playlist, (s) => s.repeat);
  const toggleShuffle = useStore(playlist, (s) => s.toggleShuffle);
  const cycleRepeat = useStore(playlist, (s) => s.cycleRepeat);
  const slot = skin.manifest.components.transport;
  const groupRef = useRef<HTMLDivElement>(null);
  useCssVars(groupRef, { '--na-transport-gap': `${slot.gap}px` });
  const { icons } = skin.manifest;
  const urls = skin.assetUrls;
  const button = buttonStyleOf(skin, slot.button);
  const toggle = buttonStyleOf(skin, slot.toggleButton);
  const [previous, stop, next] = player.controls;
  const describe = (id: TransportControlId): string | undefined =>
    !player.hasPlaylist && (id === 'previous' || id === 'next') ? NOTE_ID : undefined;
  const renderControl = (control: typeof previous) =>
    control === undefined ? null : (
      <GraphicButton
        key={control.id}
        look={
          control.id === 'play' || control.id === 'pause'
            ? buttonStyleOf(skin, slot.playButton)
            : button
        }
        assetUrls={urls}
        label={control.label}
        icon={TRANSPORT_ICONS[control.id]}
        iconAsset={iconAsset(icons, TRANSPORT_ICONS[control.id])}
        playing={control.id === 'pause'}
        part={`transport-${control.id}`}
        unavailable={control.unavailable}
        describedBy={describe(control.id)}
        onActivate={control.onActivate}
      />
    );
  const repeatIcon: GlyphId = repeat === 'track' ? 'repeat-one' : 'repeat';
  return (
    <RegionFrame id="transport" titleId="transport-heading" heading={STRINGS.regions.transport}>
      <div
        ref={groupRef}
        className={styles.transport}
        data-slot="transport"
        data-variant={slot.arrangement}
        role="group"
        aria-label={STRINGS.player.transport}
      >
        <div className={styles.cluster} data-part="transport-main">
          {renderControl(previous)}
          {renderControl(player.playPause)}
          {renderControl(stop)}
          {renderControl(next)}
        </div>
        <div className={styles.cluster} data-part="transport-extra">
          <GraphicButton
            look={toggle}
            assetUrls={urls}
            label={STRINGS.player.open}
            icon="open"
            iconAsset={iconAsset(icons, 'open')}
            part="open-file"
            unavailable={!player.live}
            onActivate={player.open}
          />
          <GraphicButton
            look={toggle}
            assetUrls={urls}
            label={STRINGS.playlist.shuffle}
            icon="shuffle"
            iconAsset={iconAsset(icons, 'shuffle')}
            part="playlist-shuffle"
            pressed={shuffle}
            unavailable={playlistContext === null}
            onActivate={toggleShuffle}
          />
          <GraphicButton
            look={toggle}
            assetUrls={urls}
            label={STRINGS.playlist.repeatLabel(STRINGS.playlist.repeatValue[repeat])}
            icon={repeatIcon}
            iconAsset={iconAsset(icons, repeatIcon)}
            part="playlist-repeat"
            pressed={repeat !== 'off'}
            unavailable={playlistContext === null}
            onActivate={cycleRepeat}
          />
        </div>
        {player.hasPlaylist ? null : (
          <p id={NOTE_ID} className={styles.hidden} data-part="unavailable-note">
            {STRINGS.player.playlistNote}
          </p>
        )}
      </div>
    </RegionFrame>
  );
}

/** Seek slider with elapsed and total time in the skin's time display. */
export function SeekRegion() {
  const skin = useSkin();
  const player = usePlayerModel();
  const slot = skin.manifest.components.seek;
  const time = displayStyleOf(skin, slot.time);
  const durationSec = player.durationSec ?? 0;
  const seekable = player.durationSec !== null && player.durationSec > 0;
  const max = seekable ? Math.floor(durationSec) : 0;
  const elapsed = <Display look={time} text={player.elapsed} part="elapsed" />;
  const duration = <Display look={time} text={player.duration} part="duration" />;
  const slider = (
    <Slider
      id="player-seek"
      look={sliderStyleOf(skin, slot.control)}
      assetUrls={skin.assetUrls}
      label={STRINGS.player.seek}
      min={0}
      max={max}
      keyStep={5}
      pageStep={30}
      snap={1}
      value={Math.min(Math.floor(player.positionSec), max)}
      valueText={STRINGS.player.seekValueText(player.elapsed, player.duration)}
      disabled={!seekable}
      part="seek-slider"
      onChange={player.seek}
    />
  );
  return (
    <RegionFrame id="seek" titleId="seek-heading" heading={STRINGS.regions.seek}>
      <div className={styles.seek} data-slot="seek" data-variant={slot.timePlacement}>
        {slot.timePlacement === 'split' ? (
          <>
            <span className={styles.time} data-part="now-playing-position">
              {elapsed}
            </span>
            <span className={styles.seekTrack}>{slider}</span>
            <span className={styles.time}>{duration}</span>
          </>
        ) : (
          <>
            <span className={styles.seekTrack}>{slider}</span>
            <span className={styles.time} data-part="now-playing-position">
              {elapsed}
              <span className={styles.separator} aria-hidden="true">
                /
              </span>
              {duration}
            </span>
          </>
        )}
      </div>
    </RegionFrame>
  );
}

/** Volume as a slider or a knob, with an optional mute toggle. */
export function VolumeRegion() {
  const skin = useSkin();
  const player = usePlayerModel();
  const slot = skin.manifest.components.volume;
  const control = controlOf(skin, slot.control);
  const common = {
    id: 'player-volume',
    assetUrls: skin.assetUrls,
    label: STRINGS.player.volume,
    min: 0,
    max: 100,
    keyStep: 1,
    pageStep: 10,
    value: player.volumePercent,
    valueText: `${String(player.volumePercent)}%`,
    part: 'volume-slider',
    onChange: player.setVolumePercent,
  } as const;
  return (
    <RegionFrame id="volume" titleId="volume-heading" heading={STRINGS.regions.volume}>
      <div
        className={styles.volume}
        data-slot="volume"
        data-variant={control.kind}
        role="group"
        aria-label={STRINGS.player.volumeGroup}
      >
        {slot.muteButton === null ? null : (
          <GraphicButton
            look={buttonStyleOf(skin, slot.muteButton)}
            assetUrls={skin.assetUrls}
            label={STRINGS.player.mute}
            icon={player.muted ? 'mute' : 'volume'}
            iconAsset={iconAsset(skin.manifest.icons, player.muted ? 'mute' : 'volume')}
            part="mute"
            pressed={player.muted}
            onActivate={player.toggleMute}
          />
        )}
        <span className={styles.volumeControl}>
          {control.kind === 'knob' ? (
            <Knob look={control.style} {...common} />
          ) : (
            <Slider look={control.style} {...common} />
          )}
        </span>
      </div>
    </RegionFrame>
  );
}

/** Player messages (playback and open errors). Shown inside the shell status region. */
export function PlayerMessage() {
  const player = usePlayerModel();
  return <StatusText tone={player.isError ? 'danger' : 'neutral'}>{player.message}</StatusText>;
}
