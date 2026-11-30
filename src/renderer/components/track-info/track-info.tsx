import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useSkin } from '@renderer/app/skin/skin-context';
import { colorRefVar } from '@renderer/components/color-ref';
import type { DisplayStyleDef } from '@renderer/components/skin-types';
import { SURFACE_CLASS, useSurface } from '@renderer/components/surface';
import { useCssVars } from '@renderer/components/use-css-vars';
import styles from './track-info.module.css';

export type TrackInfoVariant = 'stacked' | 'marquee-line' | 'lcd-two-line' | 'plaque';

export interface TrackInfoLabels {
  readonly group: string;
  readonly title: string;
  readonly artist: string;
  readonly album: string;
}

export interface TrackInfoProps {
  readonly variant: TrackInfoVariant;
  readonly display: DisplayStyleDef;
  readonly title: string;
  readonly artist: string;
  readonly album: string;
  readonly showAlbum: boolean;
  readonly labels: TrackInfoLabels;
}

/** Overflow of a marquee line in pixels. Zero when the text fits. */
export function marqueeShift(scrollWidth: number, clientWidth: number): number {
  return scrollWidth > clientWidth ? scrollWidth - clientWidth : 0;
}

function MarqueeLine({ children }: { readonly children: ReactNode }) {
  const outer = useRef<HTMLSpanElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    const measure = (): void => {
      if (outer.current !== null && inner.current !== null) {
        setShift(marqueeShift(inner.current.scrollWidth, outer.current.clientWidth));
      }
    };
    measure();
    if (outer.current === null || typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(outer.current);
    return () => {
      observer.disconnect();
    };
  }, [children]);
  useCssVars(inner, { '--na-marquee-shift': `${-shift}px` });
  return (
    <span ref={outer} className={styles.marquee} data-overflow={shift > 0 ? 'true' : undefined}>
      <span ref={inner} className={styles.marqueeText}>
        {children}
      </span>
    </span>
  );
}

/**
 * Title, artist and album of the current track. The text is always real text, so assistive
 * technology reads all of it even when a marquee scrolls or a line is clipped.
 */
export function TrackInfo({
  variant,
  display,
  title,
  artist,
  album,
  showAlbum,
  labels,
}: TrackInfoProps) {
  const skin = useSkin();
  const ref = useRef<HTMLDivElement>(null);
  const surface = useSurface(ref, skin, display.background);
  useCssVars(ref, {
    '--na-display-font': `var(--na-font-family-${display.font})`,
    '--na-display-size': `${display.fontSize}px`,
    '--na-display-color': colorRefVar(display.color),
    '--na-display-glow': `${display.glowRadius}px`,
    '--na-display-spacing': `${display.letterSpacing}em`,
  });
  const lines = (
    <dl className={styles.list}>
      <div data-part="now-playing-title" className={styles.title}>
        <dt className={styles.hidden}>{labels.title}</dt>
        <dd className={styles.line}>{title}</dd>
      </div>
      <div data-part="now-playing-artist" className={styles.metaItem}>
        <dt className={styles.hidden}>{labels.artist}</dt>
        <dd className={styles.line}>{artist}</dd>
      </div>
      {showAlbum ? (
        <div data-part="now-playing-album" className={styles.metaItem}>
          <dt className={styles.hidden}>{labels.album}</dt>
          <dd className={styles.line}>{album}</dd>
        </div>
      ) : null}
    </dl>
  );
  return (
    <div
      ref={ref}
      className={`${styles.info} ${surface.key === null ? '' : SURFACE_CLASS}`}
      role="group"
      aria-label={labels.group}
      data-part="now-playing"
      data-variant={variant}
      data-uppercase={display.uppercase ? 'true' : undefined}
      data-scanlines={display.scanlines ? 'true' : undefined}
    >
      {variant === 'marquee-line' ? <MarqueeLine>{lines}</MarqueeLine> : lines}
    </div>
  );
}
