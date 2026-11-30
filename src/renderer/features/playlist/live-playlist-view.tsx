import { useLayoutEffect, useRef, useState } from 'react';
import { STRINGS } from '@renderer/app/strings/en';
import { useSkin } from '@renderer/app/skin/skin-context';
import { buttonStyleOf } from '@renderer/app/skin/skin-parts';
import { Artwork } from '@renderer/components/artwork';
import { GraphicButton } from '@renderer/components/button';
import { Icon } from '@renderer/components/icon';
import { RegionFrame } from '@renderer/components/region-frame';
import { StatusText } from '@renderer/components/status-text';
import { useCssVars } from '@renderer/components/use-css-vars';
import type { LivePlaylist } from './use-live-playlist';
import styles from './playlist-view.module.css';

/** Where focus should land after a row action re-renders the list. */
type FocusTarget =
  | { readonly kind: 'row'; readonly index: number; readonly part: string }
  | { readonly kind: 'add' };

/**
 * Dense playlist. The list body is the only scrolling region of the shell. Row actions are
 * small native buttons (not skin buttons) so a long list stays cheap to render.
 */
export function LivePlaylistView({ playlist }: { readonly playlist: LivePlaylist }) {
  const skin = useSkin();
  const slot = skin.manifest.components.playlist;
  const toolbar = buttonStyleOf(skin, slot.toolbarButton);
  const urls = skin.assetUrls;
  const icons = skin.manifest.icons;
  const rootRef = useRef<HTMLDivElement>(null);
  const [focusTarget, setFocusTarget] = useState<FocusTarget | null>(null);
  const last = playlist.rows.length - 1;
  useCssVars(rootRef, {
    '--na-row-height': `${slot.rowHeight}px`,
    '--na-scrollbar-width': `${slot.scrollbarWidth}px`,
  });

  // Moving or removing a row re-orders the DOM, which can drop keyboard focus. Put it back.
  useLayoutEffect(() => {
    if (focusTarget === null || rootRef.current === null) {
      return;
    }
    const root = rootRef.current;
    const selector =
      focusTarget.kind === 'add'
        ? '[data-part="playlist-add-files"]'
        : `li[data-index="${String(focusTarget.index)}"] [data-part="${focusTarget.part}"]`;
    const target = root.querySelector<HTMLElement>(selector);
    (target ?? root.querySelector<HTMLElement>('[data-part="playlist-add-files"]'))?.focus();
    setFocusTarget(null);
  }, [focusTarget, playlist.rows]);

  const removeRow = (index: number): void => {
    playlist.remove(index);
    setFocusTarget(
      index < last
        ? { kind: 'row', index, part: 'track-play' }
        : index > 0
          ? { kind: 'row', index: index - 1, part: 'track-play' }
          : { kind: 'add' },
    );
  };

  const moveRow = (index: number, to: number, part: string): void => {
    if (to < 0 || to > last) {
      return;
    }
    playlist.move(index, to);
    setFocusTarget({ kind: 'row', index: to, part });
  };

  return (
    <RegionFrame id="playlist" titleId="playlist-heading" heading={STRINGS.regions.playlist}>
      <div
        className={styles.root}
        ref={rootRef}
        data-slot="playlist"
        data-variant={slot.rowVariant}
        data-thumbnails={slot.columns.thumbnail ? 'true' : undefined}
      >
        <div className={styles.toolbar}>
          <div
            className={styles.actions}
            data-part="playlist-actions"
            role="group"
            aria-label={STRINGS.playlist.actionsLabel}
          >
            <GraphicButton
              look={toolbar}
              assetUrls={urls}
              label={STRINGS.playlist.addFiles}
              icon="open"
              iconAsset={icons.open}
              part="playlist-add-files"
              onActivate={playlist.addFiles}
            />
            <GraphicButton
              look={toolbar}
              assetUrls={urls}
              label={STRINGS.playlist.addFolder}
              icon="folder"
              part="playlist-add-folder"
              onActivate={playlist.addFolder}
            />
            <GraphicButton
              look={toolbar}
              assetUrls={urls}
              label={STRINGS.playlist.clear}
              icon="clear"
              iconAsset={icons.clear}
              part="playlist-clear"
              unavailable={playlist.rows.length === 0}
              onActivate={() => {
                if (playlist.rows.length > 0) {
                  playlist.clear();
                  setFocusTarget({ kind: 'add' });
                }
              }}
            />
          </div>
          <p className={styles.count} data-part="playlist-count">
            {playlist.countText}
          </p>
        </div>
        {slot.header && playlist.rows.length > 0 ? (
          <div className={styles.header} aria-hidden="true" data-part="playlist-header">
            {slot.columns.index ? <span className={styles.index}>#</span> : null}
            {slot.columns.thumbnail ? <span className={styles.thumb} /> : null}
            <span className={styles.info}>{STRINGS.player.titleLabel}</span>
            {slot.columns.duration ? (
              <span className={styles.duration}>{STRINGS.playlist.timeHeader}</span>
            ) : null}
            <span className={styles.rowActions} />
          </div>
        ) : null}
        {playlist.rows.length === 0 ? (
          <p className={styles.empty} data-part="playlist-empty">
            {playlist.loading ? STRINGS.playlist.loading : STRINGS.playlist.emptyLive}
          </p>
        ) : null}
        <ul
          className={styles.list}
          data-part="playlist-items"
          aria-label={STRINGS.playlist.listLabel}
        >
          {playlist.rows.map((row) => (
            <li
              key={row.key}
              className={styles.row}
              data-part="playlist-item"
              data-index={row.index}
              data-odd={row.index % 2 === 1 ? 'true' : undefined}
              data-current={row.isCurrent ? 'true' : undefined}
              data-unavailable={row.available ? undefined : 'true'}
              aria-current={row.isCurrent ? 'true' : undefined}
            >
              {slot.columns.index ? (
                <span className={styles.index} aria-hidden="true">
                  {row.index + 1}
                </span>
              ) : null}
              {slot.columns.thumbnail ? (
                <span className={styles.thumb}>
                  <Artwork url={row.artworkUrl} alt="" part="playlist-artwork" />
                </span>
              ) : null}
              <div className={styles.info} data-part="track-info">
                <button
                  type="button"
                  className={styles.title}
                  data-part="track-play"
                  aria-label={STRINGS.playlist.play(row.title)}
                  aria-keyshortcuts="Delete"
                  onClick={() => {
                    playlist.play(row.index);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Delete') {
                      event.preventDefault();
                      removeRow(row.index);
                    } else if (event.altKey && event.key === 'ArrowUp') {
                      event.preventDefault();
                      moveRow(row.index, row.index - 1, 'track-play');
                    } else if (event.altKey && event.key === 'ArrowDown') {
                      event.preventDefault();
                      moveRow(row.index, row.index + 1, 'track-play');
                    }
                  }}
                >
                  {row.title}
                </button>
                <span className={styles.meta}>
                  <span className={styles.artist} data-part="track-artist">
                    {row.artist}
                  </span>
                  <span className={styles.album} data-part="track-album">
                    {row.album}
                  </span>
                </span>
                {row.isCurrent ? (
                  <span className={styles.marker} data-part="track-marker">
                    {STRINGS.playlist.nowPlayingMarker}
                  </span>
                ) : null}
                {row.available ? null : (
                  <span className={styles.missing} data-part="track-missing">
                    {STRINGS.playlist.missing}
                  </span>
                )}
              </div>
              {slot.columns.duration ? (
                <span className={styles.duration} data-part="track-duration">
                  {row.duration}
                </span>
              ) : null}
              <div
                className={styles.rowActions}
                data-part="track-actions"
                role="group"
                aria-label={row.title}
              >
                <button
                  type="button"
                  className={styles.rowButton}
                  aria-label={STRINGS.playlist.moveUp(row.title)}
                  aria-disabled={row.index === 0 ? true : undefined}
                  data-part="track-move-up"
                  onClick={() => {
                    moveRow(row.index, row.index - 1, 'track-move-up');
                  }}
                >
                  <Icon id="up" />
                </button>
                <button
                  type="button"
                  className={styles.rowButton}
                  aria-label={STRINGS.playlist.moveDown(row.title)}
                  aria-disabled={row.index === last ? true : undefined}
                  data-part="track-move-down"
                  onClick={() => {
                    moveRow(row.index, row.index + 1, 'track-move-down');
                  }}
                >
                  <Icon id="down" />
                </button>
                <button
                  type="button"
                  className={styles.rowButton}
                  aria-label={STRINGS.playlist.remove(row.title)}
                  data-part="track-remove"
                  onClick={() => {
                    removeRow(row.index);
                  }}
                >
                  <Icon id="close" />
                </button>
              </div>
            </li>
          ))}
        </ul>
        <StatusText tone={playlist.noticeText === '' ? 'neutral' : 'warning'}>
          {playlist.noticeText}
        </StatusText>
      </div>
    </RegionFrame>
  );
}
