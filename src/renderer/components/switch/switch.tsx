import { useRef } from 'react';
import { assetCssUrl, colorRefVar } from '@renderer/components/color-ref';
import type { AssetUrlMap, SwitchStyleDef } from '@renderer/components/skin-types';
import { useCssVars } from '@renderer/components/use-css-vars';
import styles from './switch.module.css';

export interface SwitchProps {
  /** The skin control definition that decides the look. */
  readonly look: SwitchStyleDef;
  readonly assetUrls: AssetUrlMap;
  /** Visible label and accessible name. */
  readonly label: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly part?: string;
  readonly id?: string;
}

/**
 * Two-state switch (lever, latch, LED button or rocker). Always `role="switch"` with
 * `aria-checked`; Space and Enter toggle it through the native button. The skin changes the look only.
 */
export function Switch({
  look: style,
  assetUrls,
  label,
  checked,
  onChange,
  part = 'switch',
  id,
}: SwitchProps) {
  const ref = useRef<HTMLDivElement>(null);
  useCssVars(ref, {
    '--na-switch-w': `${style.width}px`,
    '--na-switch-h': `${style.height}px`,
    '--na-switch-led': colorRefVar(style.ledColor),
    '--na-switch-on-art': assetCssUrl(style.onAsset, assetUrls),
    '--na-switch-off-art': assetCssUrl(style.offAsset, assetUrls),
  });
  return (
    <div ref={ref} className={styles.wrap} data-label={style.label} data-part={`${part}-wrap`}>
      <span className={styles.label} id={id === undefined ? undefined : `${id}-label`}>
        {label}
      </span>
      <button
        id={id}
        type="button"
        role="switch"
        className={styles.switch}
        aria-checked={checked}
        aria-labelledby={id === undefined ? undefined : `${id}-label`}
        aria-label={id === undefined ? label : undefined}
        data-part={part}
        data-kind={style.kind}
        data-checked={checked ? 'true' : 'false'}
        onClick={() => {
          onChange(!checked);
        }}
      >
        <span className={styles.body} aria-hidden="true">
          <span className={styles.handle} />
        </span>
        <span className={styles.led} aria-hidden="true" />
      </button>
    </div>
  );
}
