import { useRef, type ReactNode } from 'react';
import { useSkin } from '@renderer/app/skin/skin-context';
import { DecorLayers } from '@renderer/components/decor/decor-layers';
import { SURFACE_CLASS, useSurface } from '@renderer/components/surface';
import { useCssVars } from '@renderer/components/use-css-vars';
import styles from './region-frame.module.css';
import type { RegionId } from './region-ids';

export interface RegionFrameProps {
  readonly id: RegionId;
  readonly titleId: string;
  readonly heading: string;
  readonly children: ReactNode;
}

/**
 * Labelled section for one region. The active skin chooses its surface, inset and whether the
 * heading is shown. The heading always stays in the accessibility tree.
 */
export function RegionFrame({ id, titleId, heading, children }: RegionFrameProps) {
  const skin = useSkin();
  const ref = useRef<HTMLElement>(null);
  const frame = skin.manifest.components.regions[id];
  const surface = useSurface(ref, skin, frame?.surface);
  useCssVars(ref, { '--na-region-inset': `${frame?.inset ?? 6}px` });
  return (
    <section
      ref={ref}
      className={`${styles.frame} ${SURFACE_CLASS}`}
      aria-labelledby={titleId}
      data-testid={id}
      data-region={id}
      data-part="frame"
      data-heading={frame?.heading ?? 'visible'}
      data-framed={surface.framed ? 'true' : undefined}
    >
      <DecorLayers skin={skin} target={id} />
      <h2 id={titleId} data-part="heading">
        {heading}
      </h2>
      <div data-part="body">{children}</div>
    </section>
  );
}
