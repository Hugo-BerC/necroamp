import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useStore } from 'zustand';
import type { SkinSummary } from '@shared/ipc';
import { skinAssetUrlSchema } from '@shared/skins';
import { STRINGS } from '@renderer/app/strings/en';
import { FOUNDATION_SKIN, FOUNDATION_SKIN_ID } from '@renderer/app/skin/foundation-skin';
import type { SkinStore } from '@renderer/app/skin/skin-store';
import { Icon } from '@renderer/components/icon';
import { StatusText } from '@renderer/components/status-text';
import styles from './skin-picker.module.css';

export interface SkinPickerProps {
  readonly store: SkinStore;
  readonly onClose: () => void;
}

const FOUNDATION_SUMMARY: SkinSummary = {
  id: FOUNDATION_SKIN_ID,
  name: FOUNDATION_SKIN.name,
  version: FOUNDATION_SKIN.version,
  author: FOUNDATION_SKIN.author,
  description: FOUNDATION_SKIN.description,
  origin: 'embedded',
  status: 'ok',
  errorCodes: [],
};

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Next enabled index in `direction`, wrapping. Returns `from` when nothing else is enabled. */
export function nextEnabledIndex(
  skins: readonly SkinSummary[],
  from: number,
  direction: 1 | -1,
): number {
  const count = skins.length;
  for (let step = 1; step <= count; step += 1) {
    const index = (from + direction * step + count * step) % count;
    if (skins[index]?.status === 'ok') {
      return index;
    }
  }
  return from;
}

/**
 * Modal skin chooser. A labelled radio group of skin cards: arrows move, Enter or Space applies,
 * Escape closes. Focus is trapped while open and restored on close. Unusable skins are listed
 * with their issue codes and cannot be chosen.
 */
export function SkinPicker({ store, onClose }: SkinPickerProps) {
  const titleId = useId();
  const hintId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const listed = useStore(store, (s) => s.skins);
  const activeId = useStore(store, (s) => s.activeId);
  const switching = useStore(store, (s) => s.switching);
  const listFailed = useStore(store, (s) => s.listFailed);
  const notice = useStore(store, (s) => s.notice);
  const skins = listed.length > 0 ? listed : [FOUNDATION_SUMMARY];
  const activeIndex = Math.max(
    0,
    skins.findIndex((skin) => skin.id === activeId),
  );
  const [focusIndex, setFocusIndex] = useState(activeIndex);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    void store.getState().refreshList();
  }, [store]);

  // Remember the opener during the first render, before the dialog moves focus, and restore it.
  const [opener] = useState<HTMLElement | null>(() =>
    document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );
  useEffect(() => {
    return () => {
      opener?.focus();
    };
  }, [opener]);

  useLayoutEffect(() => {
    cardRefs.current[focusIndex]?.focus();
  }, [focusIndex]);

  const apply = (skin: SkinSummary): void => {
    if (skin.status === 'ok') {
      void store.getState().select(skin.id);
    }
  };

  const onCardKey = (event: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      setFocusIndex(nextEnabledIndex(skins, index, 1));
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      setFocusIndex(nextEnabledIndex(skins, index, -1));
    }
  };

  const onDialogKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab' || dialogRef.current === null) {
      return;
    }
    const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (element) => element.tabIndex >= 0,
    );
    const first = focusable[0];
    const last = focusable.at(-1);
    if (first === undefined || last === undefined) {
      return;
    }
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className={styles.backdrop} data-part="skin-picker-backdrop">
      {/* The dialog handles Escape and Tab for its own content (focus trap). */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={hintId}
        data-part="skin-picker"
        onKeyDown={onDialogKey}
      >
        <header className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {STRINGS.skins.dialogTitle}
          </h2>
          <button
            type="button"
            className={styles.close}
            aria-label={STRINGS.skins.close}
            data-part="skin-picker-close"
            onClick={onClose}
          >
            <Icon id="close" />
          </button>
        </header>
        <p id={hintId} className={styles.hint}>
          {STRINGS.skins.dialogHint}
        </p>
        {listFailed ? <p className={styles.warning}>{STRINGS.skins.listFailed}</p> : null}
        <div className={styles.cards} role="radiogroup" aria-label={STRINGS.skins.groupLabel}>
          {skins.map((skin, index) => {
            const usable = skin.status === 'ok';
            const current = skin.id === activeId;
            const preview = skinAssetUrlSchema.safeParse(skin.previewUrl);
            return (
              <button
                key={skin.id}
                ref={(element) => {
                  cardRefs.current[index] = element;
                }}
                type="button"
                role="radio"
                className={styles.card}
                aria-checked={current}
                aria-disabled={usable ? undefined : true}
                aria-busy={switching && !current ? true : undefined}
                tabIndex={index === focusIndex ? 0 : -1}
                data-part="skin-card"
                data-skin-id={skin.id}
                data-status={skin.status}
                onClick={() => {
                  setFocusIndex(index);
                  apply(skin);
                }}
                onKeyDown={(event) => {
                  onCardKey(event, index);
                }}
              >
                <span className={styles.preview} aria-hidden="true">
                  {preview.success ? (
                    <img src={preview.data} alt="" className={styles.previewImage} />
                  ) : (
                    <span className={styles.monogram}>{skin.name.slice(0, 1)}</span>
                  )}
                </span>
                <span className={styles.text}>
                  <span className={styles.name}>
                    {skin.name}
                    {current ? <span className={styles.badge}>{STRINGS.skins.current}</span> : null}
                  </span>
                  <span className={styles.meta}>
                    {STRINGS.skins.version(skin.version, skin.author)}
                    {' · '}
                    {STRINGS.skins.origin[skin.origin]}
                  </span>
                  <span className={styles.description}>{skin.description}</span>
                  {usable ? null : (
                    <span className={styles.issues}>
                      {STRINGS.skins.unavailable}.{' '}
                      {STRINGS.skins.issueCodes(skin.errorCodes.join(', ') || skin.status)}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        <StatusText tone={notice === null ? 'neutral' : 'warning'}>{notice?.text ?? ''}</StatusText>
      </div>
    </div>
  );
}
