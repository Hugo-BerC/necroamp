import { useRef } from 'react';
import { skinAssetUrlSchema } from '@shared/skins';
import { Icon, type GlyphId } from '@renderer/components/icon/icon';
import type { AssetUrlMap, ButtonStyleDef } from '@renderer/components/skin-types';
import { useCssVars, type CssVarMap } from '@renderer/components/use-css-vars';
import styles from './graphic-button.module.css';

export interface GraphicButtonProps {
  /** The skin control definition that decides the look. */
  readonly look: ButtonStyleDef;
  readonly assetUrls: AssetUrlMap;
  /** Accessible name. When `text` is visible the name should contain it. */
  readonly label: string;
  readonly icon?: GlyphId;
  /** Key of a skin icon asset that replaces the built-in glyph. */
  readonly iconAsset?: string;
  readonly text?: string;
  readonly onActivate: () => void;
  /** Toggle state. Omit for plain buttons. */
  readonly pressed?: boolean;
  /** Unavailable controls stay focusable and use `aria-disabled`, not the `disabled` attribute. */
  readonly unavailable?: boolean;
  readonly describedBy?: string;
  /** True while playback runs, so a skin can show a separate face on the play/pause button. */
  readonly playing?: boolean;
  readonly part?: string;
}

const STATE_NAMES = ['normal', 'hover', 'pressed', 'disabled', 'checked'] as const;

function faceUrl(key: string | undefined, urls: AssetUrlMap): string | undefined {
  if (key === undefined || !Object.hasOwn(urls, key)) {
    return undefined;
  }
  const parsed = skinAssetUrlSchema.safeParse(urls[key]);
  return parsed.success ? `url("${parsed.data}")` : undefined;
}

/** Custom properties for one button, built from validated numbers, enums and `media://skin` URLs. */
export function buttonVars(style: ButtonStyleDef, urls: AssetUrlMap): CssVarMap {
  const vars: Record<string, string | undefined> = {
    '--na-btn-w': `${style.width}px`,
    '--na-btn-h': `${style.height}px`,
    '--na-btn-icon-scale': String(style.iconScale),
    '--na-btn-face': faceUrl(style.face, urls),
    '--na-btn-face-playing': faceUrl(style.playingFace, urls),
    '--na-btn-face-size': style.faceFit === 'contain' ? 'contain' : '100% 100%',
    '--na-btn-icon-x': `${style.iconOffset?.x ?? 0}px`,
    '--na-btn-icon-y': `${style.iconOffset?.y ?? 0}px`,
  };
  const normal = style.states.normal;
  for (const name of STATE_NAMES) {
    const state = style.states[name] ?? normal;
    vars[`--na-btn-b-${name}`] = String(state.brightness);
    vars[`--na-btn-y-${name}`] = String(state.offsetY);
    vars[`--na-btn-g-${name}`] = String(state.glow);
    vars[`--na-btn-face-${name}`] = faceUrl(style.states[name]?.face, urls);
  }
  return vars;
}

/**
 * Playback and toolbar button drawn from a skin control definition. The shape, size, face art and
 * per-state look come from the skin. Focus appearance comes from tokens only, so a skin cannot
 * remove it. Native `button` semantics give Enter and Space activation.
 */
export function GraphicButton({
  look: style,
  assetUrls,
  label,
  icon,
  iconAsset,
  text,
  onActivate,
  pressed,
  unavailable = false,
  describedBy,
  playing = false,
  part = 'control',
}: GraphicButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  useCssVars(ref, buttonVars(style, assetUrls));
  const iconSource = iconAsset === undefined ? undefined : assetUrls[iconAsset];
  return (
    <button
      ref={ref}
      type="button"
      className={styles.button}
      aria-label={text === undefined || text === label ? undefined : label}
      aria-pressed={pressed}
      aria-disabled={unavailable ? true : undefined}
      aria-describedby={describedBy}
      data-part={part}
      data-shape={style.shape}
      data-border={style.border === false ? 'none' : undefined}
      data-playing={playing ? 'true' : undefined}
      data-has-text={text === undefined ? undefined : 'true'}
      data-unavailable={unavailable ? 'true' : undefined}
      onClick={onActivate}
    >
      <span className={styles.face} aria-hidden="true" />
      <span className={styles.fill} aria-hidden="true" />
      <span className={styles.content}>
        {icon === undefined ? null : (
          <span className={styles.icon}>
            <Icon id={icon} url={iconSource} />
          </span>
        )}
        {text === undefined ? (
          <span className={styles.hidden}>{label}</span>
        ) : (
          <span className={styles.text}>{text}</span>
        )}
      </span>
    </button>
  );
}
