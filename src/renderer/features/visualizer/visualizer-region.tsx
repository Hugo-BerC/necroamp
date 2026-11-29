import { useRef, useState } from 'react';
import { STRINGS } from '@renderer/app/strings/en';
import { useSkin } from '@renderer/app/skin/skin-context';
import { assetCssUrl } from '@renderer/components/color-ref';
import { RegionFrame } from '@renderer/components/region-frame';
import { SURFACE_CLASS, useSurface } from '@renderer/components/surface';
import { useCssVars } from '@renderer/components/use-css-vars';
import { useAudioProcessingContext } from '@renderer/stores/audio-processing-context';
import { usePlayerStoreContext } from '@renderer/stores/player-store-context';
import { useLiveVisualizer, type VisualizerMode } from './use-live-visualizer';
import styles from './visualizer-view.module.css';

/**
 * Spectrum or waveform drawn the way the skin describes. One canvas is visible at a time; the
 * mode toggle appears when the skin allows it. Without audio processing the canvas stays empty.
 */
export function VisualizerRegion() {
  const skin = useSkin();
  const def = skin.manifest.visualization;
  const processing = useAudioProcessingContext();
  const player = usePlayerStoreContext();
  const [chosen, setChosen] = useState<VisualizerMode | null>(null);
  const mode: VisualizerMode = def.allowToggle ? (chosen ?? def.defaultMode) : def.defaultMode;
  const canvasRef = useLiveVisualizer(processing, player, def, mode);
  const screenRef = useRef<HTMLDivElement>(null);
  const surface = useSurface(screenRef, skin, def.surface);
  const needles =
    mode === 'spectrum' && def.spectrum.style === 'needles' && def.needles !== undefined;
  useCssVars(screenRef, {
    '--na-viz-dial': needles ? assetCssUrl(def.needles?.dial, skin.assetUrls) : undefined,
  });
  const other: VisualizerMode = mode === 'spectrum' ? 'waveform' : 'spectrum';
  return (
    <RegionFrame
      id="visualization"
      titleId="visualization-heading"
      heading={STRINGS.regions.visualization}
    >
      <div className={styles.live} data-slot="visualization" data-variant={mode}>
        <div
          ref={screenRef}
          className={`${styles.screen} ${surface.key === null ? '' : SURFACE_CLASS}`}
          data-framed={surface.framed ? 'true' : undefined}
          data-needles={needles ? 'true' : undefined}
          data-scanlines={def.scanlines ? 'true' : undefined}
        >
          <canvas
            key={mode}
            ref={canvasRef}
            className={styles.canvas}
            data-part={`${mode}-canvas`}
            data-render={mode === 'spectrum' ? def.spectrum.style : def.waveform.style}
            role="img"
            aria-label={
              mode === 'spectrum'
                ? STRINGS.visualizer.spectrumDescription
                : STRINGS.visualizer.waveformDescription
            }
          />
        </div>
        {def.allowToggle ? (
          <button
            type="button"
            className={styles.toggle}
            data-part="visualizer-mode"
            onClick={() => {
              setChosen(other);
            }}
          >
            {other === 'waveform'
              ? STRINGS.visualizer.showWaveform
              : STRINGS.visualizer.showSpectrum}
          </button>
        ) : null}
      </div>
    </RegionFrame>
  );
}
