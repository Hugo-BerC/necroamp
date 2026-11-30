import { useEffect, useRef } from 'react';
import { useStore } from 'zustand';
import { STRINGS } from '@renderer/app/strings/en';
import { formatCountdown, secondsUntil } from './format';
import { errorText } from './states';
import { useNecrogitStore, useNow } from './use-necrogit';
import styles from './necrogit.module.css';

const T = STRINGS.necrogit.auth;

/** Sign-in panel for the device flow. Shows the user code and the verification address. */
export function AuthControl() {
  const store = useNecrogitStore();
  const auth = useStore(store, (s) => s.auth);
  const busy = useStore(store, (s) => s.authBusy);
  const authError = useStore(store, (s) => s.authError);
  const pending = auth?.status === 'pending';
  const now = useNow(pending);
  const promptRef = useRef<HTMLDivElement>(null);

  // Moves focus to the code when sign-in starts, so a screen reader reads it.
  useEffect(() => {
    if (pending) promptRef.current?.focus();
  }, [pending]);

  if (auth === null) return null;

  const signInButton = (
    <button
      type="button"
      className={styles.button}
      disabled={busy}
      onClick={() => {
        void store.getState().signIn();
      }}
      data-part="necrogit-sign-in"
    >
      {busy ? T.starting : T.signIn}
    </button>
  );

  return (
    <div
      className={styles.auth}
      role="group"
      aria-label={T.heading}
      data-part="necrogit-auth"
      data-status={auth.status}
    >
      {auth.status === 'unavailable' ? <p>{T.unavailable}</p> : null}

      {auth.status === 'signedOut' ? (
        <>
          <p>{auth.lastFailure === undefined ? T.signedOut : T.failure[auth.lastFailure]}</p>
          {signInButton}
        </>
      ) : null}

      {auth.status === 'expired' ? (
        <>
          <p>{T.expiredAuth}</p>
          {signInButton}
        </>
      ) : null}

      {auth.status === 'pending' ? (
        <div
          ref={promptRef}
          tabIndex={-1}
          className={styles.devicePrompt}
          data-part="necrogit-device"
        >
          <p>
            <strong>{T.pendingTitle}</strong>
          </p>
          <p>{T.pendingSteps}</p>
          <p>
            {T.addressLabel}:{' '}
            <code data-part="necrogit-device-uri">{auth.prompt.verificationUri}</code>
          </p>
          <button
            type="button"
            className={styles.button}
            onClick={() => {
              void store.getState().openLink({ kind: 'device-verification' });
            }}
          >
            {T.openAddress}
          </button>
          <p>
            {T.codeLabel}:{' '}
            <code className={styles.deviceCode} data-part="necrogit-device-code">
              {auth.prompt.userCode}
            </code>
          </p>
          <p role="timer" aria-live="off" data-part="necrogit-device-expiry">
            {secondsUntil(auth.prompt.expiresAt, now) === 0
              ? T.expired
              : T.expiresIn(formatCountdown(secondsUntil(auth.prompt.expiresAt, now)))}
          </p>
          <button
            type="button"
            className={styles.button}
            onClick={() => {
              void store.getState().cancelSignIn();
            }}
          >
            {T.cancel}
          </button>
        </div>
      ) : null}

      {auth.status === 'signedIn' ? (
        <>
          <p data-part="necrogit-login">{T.signedIn(auth.login)}</p>
          {auth.persistence === 'session-only' ? <p>{T.sessionOnly}</p> : null}
          <button
            type="button"
            className={styles.button}
            onClick={() => {
              void store.getState().signOut();
            }}
            data-part="necrogit-sign-out"
          >
            {T.signOut}
          </button>
          <p className={styles.hint}>{T.signOutNote}</p>
        </>
      ) : null}

      {authError === null ? null : <p role="alert">{errorText(authError)}</p>}
      <p className={styles.hint}>{T.readOnlyNote}</p>
    </div>
  );
}
