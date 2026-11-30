import styles from './surface.module.css';

export { resolveSurface, useSurface, type SurfaceInfo } from './use-surface';

/** Class that makes an element draw the surface set by `useSurface`. */
export const SURFACE_CLASS: string = styles.surface ?? '';
