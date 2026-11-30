import { STRINGS } from '@renderer/app/strings/en';
import type { AuthState } from '@shared/github';
import { RegionFrame } from '@renderer/components/region-frame';
import { StatusText } from '@renderer/components/status-text';
import type { RateLimitState } from '@shared/github';
import styles from './github-view.module.css';

export const GITHUB_OPEN_ID = 'github-open-necrogit';

export interface GithubLauncherProps {
  readonly bridge: 'unknown' | 'ready' | 'unavailable';
  readonly auth: AuthState | null;
  readonly rateLimit: RateLimitState;
  readonly open: boolean;
  readonly onToggle: () => void;
}

/** One line of status for the launcher. Text only: it never carries a token or client ID. */
export function launcherStatus(props: Pick<GithubLauncherProps, 'bridge' | 'auth'>): string {
  const text = STRINGS.github.launcherStatus;
  if (props.bridge === 'unavailable') return text.unavailable;
  const auth = props.auth;
  if (auth === null) return text.checking;
  switch (auth.status) {
    case 'unavailable':
      return text.notConfigured;
    case 'signedOut':
      return text.signedOut;
    case 'pending':
      return text.pending;
    case 'signedIn':
      return text.signedIn(auth.login);
    case 'expired':
      return text.expired;
  }
}

/**
 * The `github` region: a small launcher card (ADR 0014). Sign-in state, the rate-limit summary
 * and the button that opens the NecroGit workspace. Skins keep styling it through `data-part`.
 */
export function GithubView({ bridge, auth, rateLimit, open, onToggle }: GithubLauncherProps) {
  const core = rateLimit.core;
  return (
    <RegionFrame id="github" titleId="github-heading" heading={STRINGS.regions.github}>
      <div className={styles.root}>
        <p data-part="github-optional">{STRINGS.github.optional}</p>
        <p data-part="github-status">{launcherStatus({ bridge, auth })}</p>
        {core === null ? null : (
          <p data-part="github-rate-limit">
            {STRINGS.github.rateLimit(core.remaining, core.limit)}
          </p>
        )}
        <button
          id={GITHUB_OPEN_ID}
          type="button"
          className={styles.open}
          data-part="github-open"
          aria-pressed={open}
          aria-keyshortcuts="Control+Shift+G Meta+Shift+G"
          onClick={onToggle}
        >
          {open ? STRINGS.necrogit.close : STRINGS.necrogit.open}
        </button>
        <StatusText>{open ? STRINGS.necrogit.closeHint : ''}</StatusText>
      </div>
    </RegionFrame>
  );
}
