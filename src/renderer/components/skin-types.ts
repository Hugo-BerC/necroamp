import type { SkinManifest } from '@shared/skins';

/** Style definitions as declared in a skin manifest. Components receive these, never raw JSON. */
export type ButtonStyleDef = SkinManifest['controls']['buttons'][string];
export type SliderStyleDef = SkinManifest['controls']['sliders'][string];
export type KnobStyleDef = SkinManifest['controls']['knobs'][string];
export type SwitchStyleDef = SkinManifest['controls']['switches'][string];
export type DisplayStyleDef = SkinManifest['controls']['displays'][string];
export type ControlRef = SkinManifest['components']['equalizer']['band'];
export type SkinComponents = SkinManifest['components'];
export type VisualizationDef = SkinManifest['visualization'];
export type AssetUrlMap = Readonly<Record<string, string>>;
