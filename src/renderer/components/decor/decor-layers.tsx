import { useRef } from 'react';
import { skinAssetUrlSchema, type ResolvedSkin, type RegionId } from '@shared/skins';
import { useCssVars } from '@renderer/components/use-css-vars';
import styles from './decor-layers.module.css';

type DecorDef = ResolvedSkin['manifest']['layout']['decor'][number];

function DecorLayer({ decor, url }: { readonly decor: DecorDef; readonly url: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useCssVars(ref, {
    '--na-decor-image': `url("${url}")`,
    '--na-decor-width': `${decor.width}px`,
    '--na-decor-height': `${decor.height}px`,
    '--na-decor-x': `${decor.offsetX}px`,
    '--na-decor-y': `${decor.offsetY}px`,
    '--na-decor-opacity': String(decor.opacity),
    '--na-decor-blend': decor.blend,
  });
  return (
    <div
      ref={ref}
      className={styles.decor}
      aria-hidden="true"
      data-part="decor"
      data-anchor={decor.anchor}
      data-layer={decor.layer}
      data-motion={decor.motion}
    />
  );
}

export interface DecorLayersProps {
  readonly skin: ResolvedSkin;
  readonly target: 'app' | RegionId;
}

/**
 * Purely decorative layers declared by the skin for one target. They never take pointer events
 * and are hidden from assistive technology. Motion is CSS only and off under reduced motion.
 */
export function DecorLayers({ skin, target }: DecorLayersProps) {
  const layers = skin.manifest.layout.decor.filter((decor) => decor.target === target);
  return (
    <>
      {layers.map((decor, index) => {
        const url = skin.assetUrls[decor.asset];
        const parsed = skinAssetUrlSchema.safeParse(url);
        return parsed.success ? (
          <DecorLayer key={`${decor.asset}:${String(index)}`} decor={decor} url={parsed.data} />
        ) : null;
      })}
    </>
  );
}
