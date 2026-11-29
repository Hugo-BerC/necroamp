import { STRINGS } from '@renderer/app/strings/en';
import { useSkin } from '@renderer/app/skin/skin-context';
import {
  buttonStyleOf,
  controlOf,
  switchStyleOf,
  type ResolvedControl,
} from '@renderer/app/skin/skin-parts';
import { GraphicButton } from '@renderer/components/button';
import { Knob } from '@renderer/components/knob';
import { RegionFrame } from '@renderer/components/region-frame';
import { Slider } from '@renderer/components/slider';
import { Switch } from '@renderer/components/switch';
import type { AssetUrlMap } from '@renderer/components/skin-types';
import type { LiveEqualizer } from './use-live-equalizer';
import styles from './equalizer-view.module.css';

/** Keyboard steps of every equalizer control (contract section 9). */
export const EQ_KEY_STEP_DB = 0.5;
export const EQ_PAGE_STEP_DB = 3;

interface GainControlProps {
  readonly control: ResolvedControl;
  readonly assetUrls: AssetUrlMap;
  readonly id: string;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly value: number;
  readonly valueText: string;
  readonly part: string;
  readonly onChange: (db: number) => void;
}

function GainControl({ control, ...props }: GainControlProps) {
  const range = { keyStep: EQ_KEY_STEP_DB, pageStep: EQ_PAGE_STEP_DB, snap: EQ_KEY_STEP_DB };
  return control.kind === 'knob' ? (
    <Knob look={control.style} {...range} {...props} />
  ) : (
    <Slider look={control.style} {...range} {...props} />
  );
}

/**
 * Presentational equalizer. It receives a plain model and knows nothing about playback. The
 * skin chooses slider or knob controls, the bypass switch, preset presentation and labels.
 */
export function LiveEqualizerView({ eq }: { readonly eq: LiveEqualizer }) {
  const skin = useSkin();
  const slot = skin.manifest.components.equalizer;
  const urls = skin.assetUrls;
  const band = controlOf(skin, slot.band, true);
  const preamp = controlOf(skin, slot.preamp, true);
  const presetIndex = eq.presets.indexOf(eq.preset);
  const nextPreset = eq.presets[(presetIndex + 1) % eq.presets.length] ?? eq.presets[0];
  const presetName = eq.isCustom ? STRINGS.equalizer.custom : eq.preset;

  const preampColumn = (
    <div className={styles.column} data-part="eq-preamp">
      {slot.showValues ? (
        <output className={styles.value} data-part="eq-preamp-value" htmlFor="eq-preamp-slider">
          {eq.preamp.shortValue}
        </output>
      ) : null}
      <div className={styles.control}>
        <GainControl
          control={preamp}
          assetUrls={urls}
          id="eq-preamp-slider"
          label={STRINGS.equalizer.preamp}
          min={eq.preamp.min}
          max={eq.preamp.max}
          value={eq.preamp.valueDb}
          valueText={eq.preamp.valueText}
          part="eq-preamp-slider"
          onChange={eq.preamp.set}
        />
      </div>
      <span className={styles.label} aria-hidden="true">
        {STRINGS.equalizer.preamp}
      </span>
    </div>
  );

  const scale = slot.showGainScale ? (
    <div className={styles.scale} aria-hidden="true" data-part="eq-scale">
      <span>{`+${String(eq.gainMax)}`}</span>
      <span>0</span>
      <span>{String(eq.gainMin)}</span>
    </div>
  ) : null;

  return (
    <RegionFrame id="equalizer" titleId="equalizer-heading" heading={STRINGS.regions.equalizer}>
      <div
        className={styles.root}
        data-slot="equalizer"
        data-variant={slot.arrangement}
        data-control={band.kind}
        data-show-values={slot.showValues ? 'true' : undefined}
        data-show-labels={slot.showFrequencyLabels ? 'true' : undefined}
      >
        <div
          className={styles.bar}
          data-part="eq-controls"
          role="group"
          aria-label={STRINGS.equalizer.controls}
        >
          <Switch
            id="eq-bypass-toggle"
            look={switchStyleOf(skin, slot.bypass)}
            assetUrls={urls}
            label={STRINGS.equalizer.bypass}
            checked={eq.bypass}
            part="eq-bypass"
            onChange={eq.setBypass}
          />
          <div className={styles.preset} data-part="eq-preset">
            {slot.presets === 'cycle-button' ? (
              <GraphicButton
                look={buttonStyleOf(skin, slot.presetButton ?? '')}
                assetUrls={urls}
                label={STRINGS.equalizer.presetCycle(presetName)}
                text={presetName}
                part="eq-preset-cycle"
                onActivate={() => {
                  if (nextPreset !== undefined) {
                    eq.selectPreset(nextPreset);
                  }
                }}
              />
            ) : (
              <>
                <label htmlFor="eq-preset-select">{STRINGS.equalizer.preset}</label>
                <select
                  id="eq-preset-select"
                  className={styles.select}
                  value={eq.preset}
                  onChange={(event) => {
                    eq.selectPreset(event.currentTarget.value);
                  }}
                >
                  {eq.isCustom ? (
                    <option value={eq.preset} disabled>
                      {STRINGS.equalizer.custom}
                    </option>
                  ) : null}
                  {eq.presets.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </div>
        <div className={styles.board} data-part="eq-board">
          {slot.arrangement === 'preamp-first' ? preampColumn : null}
          {slot.arrangement === 'preamp-first' ? (
            <span className={styles.divider} aria-hidden="true" />
          ) : null}
          {scale}
          <div
            className={styles.bands}
            data-part="eq-bands"
            role="group"
            aria-label={STRINGS.equalizer.bands}
          >
            {eq.bands.map((item) => (
              <div key={item.index} className={styles.column} data-part="eq-band">
                {slot.showValues ? (
                  <output
                    className={styles.value}
                    data-part="eq-band-gain"
                    htmlFor={`eq-band-${item.index}`}
                  >
                    {item.shortValue}
                  </output>
                ) : null}
                <div className={styles.control}>
                  <GainControl
                    control={band}
                    assetUrls={urls}
                    id={`eq-band-${item.index}`}
                    label={item.label}
                    min={eq.gainMin}
                    max={eq.gainMax}
                    value={item.gainDb}
                    valueText={item.valueText}
                    part="eq-band-slider"
                    onChange={item.set}
                  />
                </div>
                <span className={styles.label} data-part="eq-band-frequency" aria-hidden="true">
                  {item.shortText}
                </span>
              </div>
            ))}
          </div>
          {slot.arrangement === 'bands-then-preamp' ? (
            <span className={styles.divider} aria-hidden="true" />
          ) : null}
          {slot.arrangement === 'bands-then-preamp' ? preampColumn : null}
        </div>
      </div>
    </RegionFrame>
  );
}
