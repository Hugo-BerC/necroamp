import { useRef, type ReactNode } from 'react';
import { useSkin } from '@renderer/app/skin/skin-context';
import { colorRefVar } from '@renderer/components/color-ref';
import type { DisplayStyleDef } from '@renderer/components/skin-types';
import { SURFACE_CLASS, useSurface } from '@renderer/components/surface';
import { useCssVars } from '@renderer/components/use-css-vars';
import { SevenSegment, isSevenSegmentText } from './seven-segment';
import styles from './display.module.css';

export interface DisplayProps {
  /** The skin control definition that decides the look. */
  readonly look: DisplayStyleDef;
  /** Plain text. It is rendered as text only, never as markup. */
  readonly text: string;
  readonly part?: string;
  /** Replaces the text in the accessibility tree, for example `Elapsed 1:01`. */
  readonly accessibleText?: string;
  readonly children?: ReactNode;
}

/**
 * Read-only text display: plain text, or a seven-segment readout for digits, `:` and `-`.
 * Any other text in a seven-segment style falls back to plain text, so nothing is ever hidden.
 */
export function Display({
  look: style,
  text,
  part = 'display',
  accessibleText,
  children,
}: DisplayProps) {
  const skin = useSkin();
  const ref = useRef<HTMLSpanElement>(null);
  const surface = useSurface(ref, skin, style.background);
  useCssVars(ref, {
    '--na-display-font': `var(--na-font-family-${style.font})`,
    '--na-display-size': `${style.fontSize}px`,
    '--na-display-color': colorRefVar(style.color),
    '--na-display-glow': `${style.glowRadius}px`,
    '--na-display-spacing': `${style.letterSpacing}em`,
  });
  const segments = style.kind === 'seven-segment' && isSevenSegmentText(text);
  return (
    <span
      ref={ref}
      className={`${styles.display} ${surface.key === null ? '' : SURFACE_CLASS}`}
      data-part={part}
      data-kind={segments ? 'seven-segment' : 'text'}
      data-uppercase={style.uppercase ? 'true' : undefined}
      data-scanlines={style.scanlines ? 'true' : undefined}
      data-surface={surface.key === null ? undefined : 'true'}
    >
      {segments ? (
        <>
          <SevenSegment text={text} />
          <span className={styles.visuallyHidden}>{accessibleText ?? text}</span>
        </>
      ) : accessibleText === undefined ? (
        <span className={styles.text}>{text}</span>
      ) : (
        <>
          <span className={styles.text} aria-hidden="true">
            {text}
          </span>
          <span className={styles.visuallyHidden}>{accessibleText}</span>
        </>
      )}
      {children}
    </span>
  );
}
