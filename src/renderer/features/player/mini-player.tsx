import { STRINGS } from '@renderer/app/strings/en';
import { usePlayerModel } from './use-player-model';
import styles from './mini-player.module.css';

/**
 * Slim transport strip shown under the NecroGit workspace. It calls the same player actions as
 * the player regions (previous, play or pause, next) and reads the same state. It owns no audio
 * state and no timing: opening or closing NecroGit never restarts playback.
 */
export function MiniPlayer() {
  const player = usePlayerModel();
  const [previous, , next] = player.controls;
  const hasTrack = player.title !== '';
  const buttons = [previous, player.playPause, next];
  return (
    <section
      className={styles.strip}
      aria-label={STRINGS.necrogit.miniPlayerLabel}
      data-part="mini-player"
    >
      <div className={styles.buttons}>
        {buttons.map((control) =>
          control === undefined ? null : (
            <button
              key={control.id}
              type="button"
              className={styles.button}
              aria-disabled={control.unavailable ? true : undefined}
              data-part={`mini-${control.id}`}
              data-unavailable={control.unavailable ? 'true' : undefined}
              onClick={() => {
                if (!control.unavailable) control.onActivate();
              }}
            >
              {control.label}
            </button>
          ),
        )}
      </div>
      <p className={styles.title} data-part="mini-title">
        {hasTrack
          ? player.artist === ''
            ? player.title
            : `${player.title} · ${player.artist}`
          : STRINGS.necrogit.miniPlayer.nothing}
      </p>
      <p className={styles.time} data-part="mini-time">
        {player.elapsed} / {player.duration}
      </p>
      <progress
        className={styles.progress}
        aria-label={STRINGS.necrogit.miniPlayer.progress}
        aria-valuetext={`${player.elapsed} / ${player.duration}`}
        max={player.durationSec !== null && player.durationSec > 0 ? player.durationSec : 1}
        value={
          player.durationSec !== null && player.durationSec > 0
            ? Math.min(player.positionSec, player.durationSec)
            : 0
        }
      />
    </section>
  );
}
