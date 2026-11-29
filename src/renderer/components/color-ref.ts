import { skinAssetUrlSchema, type COLOR_REFS } from '@shared/skins';
import type { AssetUrlMap } from './skin-types';

type ColorRef = (typeof COLOR_REFS)[number];

const COLOR_REF_VARS: Readonly<Record<ColorRef, string>> = {
  accent: 'var(--na-color-accent)',
  glow: 'var(--na-color-glow)',
  text: 'var(--na-color-text)',
  textMuted: 'var(--na-color-text-muted)',
  displayText: 'var(--na-color-display-text)',
  warning: 'var(--na-color-warning)',
  danger: 'var(--na-color-danger)',
};

/** Maps a manifest color reference to the token custom property that carries it. */
export function colorRefVar(ref: ColorRef): string {
  return COLOR_REF_VARS[ref];
}

/** `url("media://skin/<uuid>")` for a declared asset key with a valid URL, otherwise `undefined`. */
export function assetCssUrl(key: string | undefined, urls: AssetUrlMap): string | undefined {
  if (key === undefined || !Object.hasOwn(urls, key)) {
    return undefined;
  }
  const parsed = skinAssetUrlSchema.safeParse(urls[key]);
  return parsed.success ? `url("${parsed.data}")` : undefined;
}
