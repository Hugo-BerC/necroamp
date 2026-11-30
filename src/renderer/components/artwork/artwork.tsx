import { useRef, useState } from 'react';
import { useSkin } from '@renderer/app/skin/skin-context';
import { STRINGS } from '@renderer/app/strings/en';
import { SURFACE_CLASS, useSurface } from '@renderer/components/surface';
import { useCssVars } from '@renderer/components/use-css-vars';
import styles from './artwork.module.css';

export type ArtworkVariant = 'plain' | 'framed' | 'bezel' | 'arched' | 'round';

export interface ArtworkProps {
  /** media://art/<token> or `null` for the placeholder. */
  readonly url: string | null;
  /** Empty string marks the image as decorative (list rows already show the title). */
  readonly alt: string;
  readonly part?: string;
  readonly variant?: ArtworkVariant;
  /** Surface key of a skin frame drawn around the image (variant `framed`). */
  readonly frame?: string;
  /** Validated `media://skin/<uuid>` URL of the skin placeholder art. */
  readonly placeholderUrl?: string;
  /** Fills the height of its container instead of the fixed list size. */
  readonly fill?: boolean;
}

/** Album art with a text-free placeholder. A failed load falls back to the placeholder. */
export function Artwork({
  url,
  alt,
  part = 'artwork',
  variant = 'plain',
  frame,
  placeholderUrl,
  fill = false,
}: ArtworkProps) {
  const skin = useSkin();
  const ref = useRef<HTMLSpanElement>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = url !== null && failedUrl !== url;
  const surface = useSurface(ref, skin, variant === 'framed' ? frame : undefined);
  useCssVars(ref, {
    '--na-artwork-placeholder':
      placeholderUrl === undefined ? undefined : `url("${placeholderUrl}")`,
  });
  return (
    <span
      ref={ref}
      className={`${styles.frame} ${surface.key === null ? '' : SURFACE_CLASS}`}
      data-part={part}
      data-variant={variant}
      data-fill={fill ? 'true' : undefined}
      data-surface={surface.key === null ? undefined : 'true'}
      data-framed={surface.framed ? 'true' : undefined}
      data-has-art={showImage ? 'true' : 'false'}
    >
      {showImage ? (
        <img
          className={styles.image}
          src={url}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => {
            setFailedUrl(url);
          }}
        />
      ) : (
        <span
          className={styles.placeholder}
          data-skin-art={placeholderUrl === undefined ? undefined : 'true'}
          {...(alt === ''
            ? { 'aria-hidden': true }
            : { role: 'img', 'aria-label': STRINGS.playlist.noArtwork })}
        />
      )}
    </span>
  );
}
