import type { ReactNode } from 'react';
import { STRINGS } from '@renderer/app/strings/en';
import type { UiError } from '@renderer/stores/necrogit-store';
import { formatTimestamp } from './format';
import styles from './necrogit.module.css';

/** User text for an error. Built from a fixed code, never from upstream text. */
export function errorText(error: UiError): string {
  const base = STRINGS.necrogit.errors[error.code];
  if (error.code === 'RATE_LIMITED' && error.retryAt !== undefined) {
    return `${base} ${STRINGS.necrogit.notice.rateLimited(
      formatTimestamp(new Date(error.retryAt).toISOString(), '').slice(11),
    )}`;
  }
  return base;
}

export interface ErrorStateProps {
  readonly error: UiError;
  readonly onRetry?: () => void;
}

/** Announced immediately (role alert). The retry button is a normal focusable control. */
export function ErrorState({ error, onRetry }: ErrorStateProps) {
  return (
    <div className={styles.state} role="alert" data-part="necrogit-error" data-code={error.code}>
      <p>{errorText(error)}</p>
      {onRetry === undefined ? null : (
        <button type="button" className={styles.button} onClick={onRetry}>
          {STRINGS.necrogit.retry}
        </button>
      )}
    </div>
  );
}

export function LoadingState({ label = STRINGS.necrogit.loading }: { readonly label?: string }) {
  return (
    <p className={styles.state} role="status" data-part="necrogit-loading">
      {label}
    </p>
  );
}

export function EmptyState({ children }: { readonly children: ReactNode }) {
  return (
    <p className={styles.state} role="status" data-part="necrogit-empty">
      {children}
    </p>
  );
}

export function StaleBadge({ stale }: { readonly stale: boolean }) {
  return stale ? (
    <span className={styles.badge} data-part="necrogit-stale">
      {STRINGS.necrogit.notice.stale}
    </span>
  ) : null;
}
