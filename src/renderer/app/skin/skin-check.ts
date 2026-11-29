import { MANDATORY_REGIONS, type RegionId, type SkinManifest } from '@shared/skins';

/**
 * Receiver-side reference check (contract section 7). The renderer re-checks every manifest it
 * receives before it renders one: a style key that does not resolve would otherwise crash a
 * component. Returns JSON paths of problems, empty when the skin is safe to render.
 *
 * Contract note: the full `validateSkinSemantics` (including contrast) is not exported from
 * `@shared/skins` yet. This covers what rendering depends on. Replace it when the shared function lands.
 */
export function findSkinProblems(manifest: SkinManifest): readonly string[] {
  const problems: string[] = [];
  const { controls, surfaces, components, layout, window: win, assets } = manifest;
  const need = (ok: boolean, path: string): void => {
    if (!ok) {
      problems.push(path);
    }
  };
  const has = (record: Readonly<Record<string, unknown>>, key: string | undefined): boolean =>
    key !== undefined && Object.hasOwn(record, key);
  const control = (ref: { kind: 'slider' | 'knob'; style: string }): boolean =>
    has(ref.kind === 'slider' ? controls.sliders : controls.knobs, ref.style);

  need(has(surfaces, 'app'), 'surfaces.app');
  need(has(controls.buttons, components.transport.button), 'components.transport.button');
  need(has(controls.buttons, components.transport.playButton), 'components.transport.playButton');
  need(
    has(controls.buttons, components.transport.toggleButton),
    'components.transport.toggleButton',
  );
  need(has(controls.sliders, components.seek.control), 'components.seek.control');
  need(has(controls.displays, components.seek.time), 'components.seek.time');
  need(control(components.volume.control), 'components.volume.control');
  need(
    components.volume.muteButton === null || has(controls.buttons, components.volume.muteButton),
    'components.volume.muteButton',
  );
  need(has(controls.displays, components.trackInfo.display), 'components.trackInfo.display');
  need(
    components.artwork.frame === undefined || has(surfaces, components.artwork.frame),
    'components.artwork.frame',
  );
  need(control(components.equalizer.band), 'components.equalizer.band');
  need(control(components.equalizer.preamp), 'components.equalizer.preamp');
  need(has(controls.switches, components.equalizer.bypass), 'components.equalizer.bypass');
  need(
    components.equalizer.presets === 'select' ||
      has(controls.buttons, components.equalizer.presetButton),
    'components.equalizer.presetButton',
  );
  need(has(controls.buttons, components.playlist.toolbarButton), 'components.playlist.toolbar');
  need(has(controls.displays, components.status.display), 'components.status.display');
  need(has(surfaces, manifest.visualization.surface), 'visualization.surface');
  need(has(surfaces, win.titleBar.surface), 'window.titleBar.surface');
  need(has(controls.buttons, win.titleBar.buttonStyle), 'window.titleBar.buttonStyle');
  need(win.frame === undefined || has(surfaces, win.frame), 'window.frame');
  for (const [id, frame] of Object.entries(components.regions)) {
    need(has(surfaces, frame.surface), `components.regions.${id}`);
  }
  for (const [key, display] of Object.entries(controls.displays)) {
    need(display.background === undefined || has(surfaces, display.background), `displays.${key}`);
  }
  for (const [key, knob] of Object.entries(controls.knobs)) {
    need(has(assets, knob.capAsset), `controls.knobs.${key}.capAsset`);
  }
  // The band slider must be vertical and the seek slider horizontal (the layout assumes it).
  const band = components.equalizer.band;
  need(
    band.kind === 'knob' || controls.sliders[band.style]?.orientation === 'vertical',
    'components.equalizer.band.orientation',
  );
  need(
    controls.sliders[components.seek.control]?.orientation === 'horizontal',
    'components.seek.control.orientation',
  );

  const placed = new Set<RegionId>();
  let hasBase = false;
  layout.variants.forEach((variant, index) => {
    hasBase ||= variant.minWidth === 0;
    const path = `layout.variants.${String(index)}`;
    need(variant.areas.length === variant.rows.length, `${path}.areas`);
    need(
      variant.areas.every((row) => row.length === variant.columns.length),
      `${path}.areas`,
    );
    for (const row of variant.areas) {
      for (const cell of row) {
        if (cell !== '.') {
          placed.add(cell);
        }
      }
    }
    for (const region of MANDATORY_REGIONS) {
      need(
        variant.areas.some((row) => row.includes(region)),
        `${path}.mandatory.${region}`,
      );
    }
  });
  need(hasBase, 'layout.variants.base');
  for (const region of placed) {
    need(Object.hasOwn(components.regions, region), `components.regions.${region}`);
  }
  return problems;
}
