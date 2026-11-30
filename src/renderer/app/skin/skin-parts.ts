import type { ResolvedSkin } from '@shared/skins';
import type {
  AssetUrlMap,
  ButtonStyleDef,
  ControlRef,
  DisplayStyleDef,
  KnobStyleDef,
  SliderStyleDef,
  SwitchStyleDef,
} from '@renderer/components/skin-types';
import { FOUNDATION_SKIN } from './foundation-skin';
import { useSkin } from './skin-context';

function required<T>(value: T | undefined, what: string): T {
  if (value === undefined) {
    throw new Error(`Foundation skin is missing ${what}.`);
  }
  return value;
}

const FALLBACK = {
  button: required(FOUNDATION_SKIN.controls.buttons['transport'], 'button transport'),
  slider: required(FOUNDATION_SKIN.controls.sliders['seek'], 'slider seek'),
  band: required(FOUNDATION_SKIN.controls.sliders['band'], 'slider band'),
  switch: required(FOUNDATION_SKIN.controls.switches['bypass'], 'switch bypass'),
  display: required(FOUNDATION_SKIN.controls.displays['info'], 'display info'),
};

/**
 * Style lookups with a Foundation fallback. `findSkinProblems` already rejects a skin whose
 * references do not resolve, so the fallback is a last line of defence, never the normal path.
 */
export function buttonStyleOf(skin: ResolvedSkin, key: string): ButtonStyleDef {
  return skin.manifest.controls.buttons[key] ?? FALLBACK.button;
}

export function sliderStyleOf(skin: ResolvedSkin, key: string, vertical = false): SliderStyleDef {
  return skin.manifest.controls.sliders[key] ?? (vertical ? FALLBACK.band : FALLBACK.slider);
}

export function knobStyleOf(skin: ResolvedSkin, key: string): KnobStyleDef | undefined {
  return skin.manifest.controls.knobs[key];
}

export function switchStyleOf(skin: ResolvedSkin, key: string): SwitchStyleDef {
  return skin.manifest.controls.switches[key] ?? FALLBACK.switch;
}

export function displayStyleOf(skin: ResolvedSkin, key: string): DisplayStyleDef {
  return skin.manifest.controls.displays[key] ?? FALLBACK.display;
}

export type ResolvedControl =
  | { readonly kind: 'slider'; readonly style: SliderStyleDef }
  | { readonly kind: 'knob'; readonly style: KnobStyleDef };

/** Resolves a slider-or-knob reference. A knob that is not declared falls back to a slider. */
export function controlOf(skin: ResolvedSkin, ref: ControlRef, vertical = false): ResolvedControl {
  if (ref.kind === 'knob') {
    const knob = knobStyleOf(skin, ref.style);
    if (knob !== undefined) {
      return { kind: 'knob', style: knob };
    }
  }
  return { kind: 'slider', style: sliderStyleOf(skin, ref.style, vertical) };
}

export interface SkinParts {
  readonly skin: ResolvedSkin;
  readonly assetUrls: AssetUrlMap;
}

/** The skin on screen plus its asset URLs. */
export function useSkinParts(): SkinParts {
  const skin = useSkin();
  return { skin, assetUrls: skin.assetUrls };
}

/** URL of an icon asset declared by the skin, if any. */
export function iconAssetKey(
  skin: ResolvedSkin,
  id: keyof ResolvedSkin['manifest']['icons'],
): string | undefined {
  return skin.manifest.icons[id];
}
