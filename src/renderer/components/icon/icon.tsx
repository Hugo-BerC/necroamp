import { useRef } from 'react';
import { skinAssetUrlSchema, type IconId } from '@shared/skins';
import { useCssVars } from '@renderer/components/use-css-vars';
import styles from './icon.module.css';

/** Glyphs the app draws itself. Skins may replace the `IconId` ones with their own art. */
export type GlyphId = IconId | 'up' | 'down' | 'folder';

interface GlyphPaths {
  readonly fill?: string;
  readonly stroke?: string;
}

/** Original geometry on a 24 by 24 grid. Trusted code: nothing here comes from a skin. */
const GLYPHS: Readonly<Record<GlyphId, GlyphPaths>> = {
  play: { fill: 'M8 5v14l11-7z' },
  pause: { fill: 'M7 5h4v14H7zM13 5h4v14h-4z' },
  stop: { fill: 'M6 6h12v12H6z' },
  previous: { fill: 'M6 5h2.5v14H6zM20 5v14L9.5 12z' },
  next: { fill: 'M15.5 5H18v14h-2.5zM4 5v14l10.5-7z' },
  shuffle: {
    stroke:
      'M3 7h3c4 0 5 10 9 10h4M3 17h3c1.5 0 2.7-.9 3.6-2.2M13.4 9.2C14.3 7.9 15.4 7 17 7h2M17 4l3 3-3 3M17 14l3 3-3 3',
  },
  repeat: {
    stroke: 'M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4',
  },
  'repeat-one': {
    stroke:
      'M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4M11 10l1.5-1v6',
  },
  volume: { fill: 'M4 9v6h4l5 4V5L8 9z', stroke: 'M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11' },
  mute: { fill: 'M4 9v6h4l5 4V5L8 9z', stroke: 'M16 9l5 6M21 9l-5 6' },
  open: { stroke: 'M12 4v11M7 10l5 5 5-5M5 20h14' },
  clear: { stroke: 'M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10 11v5M14 11v5' },
  minimize: { stroke: 'M6 18h12' },
  maximize: { stroke: 'M6 6h12v12H6z' },
  restore: { stroke: 'M9 9h9v9H9zM6 15V6h9' },
  close: { stroke: 'M6 6l12 12M18 6L6 18' },
  folder: {
    stroke:
      'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 10v6M9 13h6',
  },
  up: { stroke: 'M6 15l6-6 6 6' },
  down: { stroke: 'M6 9l6 6 6-6' },
};

export interface IconProps {
  readonly id: GlyphId;
  /** Validated `media://skin/<uuid>` URL of skin artwork that replaces the built-in glyph. */
  readonly url?: string;
}

/** Decorative icon. The accessible name belongs to the control that contains it. */
export function Icon({ id, url }: IconProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const safeUrl = url !== undefined && skinAssetUrlSchema.safeParse(url).success ? url : undefined;
  useCssVars(ref, { '--na-icon-image': safeUrl === undefined ? undefined : `url("${safeUrl}")` });
  if (safeUrl !== undefined) {
    return <span ref={ref} className={styles.skinIcon} aria-hidden="true" data-part="icon" />;
  }
  const glyph = GLYPHS[id];
  return (
    <svg
      className={styles.glyph}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      data-part="icon"
      data-icon={id}
    >
      {glyph.fill === undefined ? null : <path d={glyph.fill} fill="currentColor" />}
      {glyph.stroke === undefined ? null : (
        <path
          d={glyph.stroke}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
