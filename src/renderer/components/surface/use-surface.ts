import type { RefObject } from 'react';
import type { ResolvedSkin } from '@shared/skins';
import { useCssVars } from '@renderer/components/use-css-vars';

export interface SurfaceInfo {
  /** Surface key, or `null` when the manifest does not declare it (the element stays unstyled). */
  readonly key: string | null;
  /** True when the surface has a nine-slice frame whose asset has a resolved URL. */
  readonly framed: boolean;
}

/** Resolves a surface key against a skin. An undeclared key is treated as absent. */
export function resolveSurface(skin: ResolvedSkin, key: string | undefined): SurfaceInfo {
  if (key === undefined || !Object.hasOwn(skin.manifest.surfaces, key)) {
    return { key: null, framed: false };
  }
  const frame = skin.manifest.surfaces[key]?.frame;
  return {
    key,
    framed: frame !== undefined && Object.hasOwn(skin.assetUrls, frame.asset),
  };
}

/**
 * Points the element's generic `--na-s-*` properties at the skin's `--na-surface-<key>-*`
 * properties, so one CSS Module rule styles every surface. The key is a validated manifest key.
 */
export function useSurface(
  ref: RefObject<HTMLElement | null>,
  skin: ResolvedSkin,
  key: string | undefined,
): SurfaceInfo {
  const info = resolveSurface(skin, key);
  const vars: Record<string, string | undefined> = {};
  if (info.key !== null) {
    const prefix = `--na-surface-${info.key}`;
    vars['--na-s-color'] = `var(${prefix}-color)`;
    vars['--na-s-image'] = `var(${prefix}-image)`;
    vars['--na-s-size'] = `var(${prefix}-size)`;
    vars['--na-s-position'] = `var(${prefix}-position)`;
    vars['--na-s-repeat'] = `var(${prefix}-repeat)`;
    vars['--na-s-blend'] = `var(${prefix}-blend)`;
    vars['--na-s-radius'] = `var(${prefix}-radius)`;
    vars['--na-s-shadow'] = `var(${prefix}-shadow)`;
    if (info.framed) {
      vars['--na-s-frame-source'] = `var(${prefix}-frame-source)`;
      vars['--na-s-frame-slice'] = `var(${prefix}-frame-slice)`;
      vars['--na-s-frame-width'] = `var(${prefix}-frame-width)`;
      vars['--na-s-frame-repeat'] = `var(${prefix}-frame-repeat)`;
      vars['--na-s-frame-outset'] = `var(${prefix}-frame-outset)`;
    }
  }
  useCssVars(ref, vars);
  return info;
}
