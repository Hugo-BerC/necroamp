# Skin Engine visual differentiation

Target path after sync: `docs/testing/skin-engine-visual-differentiation.md`.

Assessment of `skins/morgul-revenant` and `skins/analog-1984` from the real screenshots in `docs/screenshots/skin-engine/` (Analog 1100x700 and 880x600, Morgul 1100x700 opened; the other captures were not re-opened in this pass). Visual review by the art-director agent. It is not human acceptance (kiroween.md rules 11 and 12).

## Per-skin table

| Aspect | Morgul Revenant | Analog 1984 |
|---|---|---|
| Artwork | Arch-shaped cover window with rune ring, arch-tracery spectrum backdrop, mottled stone texture, green glow | Square cover in a bezel, brushed aluminum faceplate, leather-grain black panels, wood cheeks, screws, cream VU dial |
| Control geometry | Hex-framed transport, diamond fader caps, thin rail sliders, horizontal volume bar, arch-shaped toggle | Rectangular keys with a round play button, machined knobs for volume and preamp, wide metal fader caps, lever switch, segmented seek slot |
| Textures | Stone, moss and iron frames, bleeding glow | Brushed metal, leather grain, dot-matrix display, specular highlights |
| Visual hierarchy | Title plaque (blackletter-influenced) dominates, then arched art and spectrum. Transport is small and low. | Amber dot-matrix display and 7-segment time lead, then VU meter and volume knob. Transport is full width, equalizer third. |
| Layout | Asymmetric: art and spectrum left; plaque, seek and volume right; playlist and equalizer side by side; status bar at the bottom | Horizontal rack of full-width bands; equalizer and playlist stacked |
| Type | Serif display and body, green on dark | Condensed sans display, monospace dot and 7-segment displays, amber on black |

Verdict: different players, not recolors. Layout topology, control silhouettes, materials, type and light color all differ.

## Remediation in this pass (skin data only)

| Item | Change |
|---|---|
| D-002 | Analog base layout: gap 8 to 6, padding 14 to 10, equalizer row 160 to 150, playlist `minmax` minimum 150 to 190, playlist surface `panel-slim` with inset 6. About 34 px more playlist height at 880x600. Not yet verified in a new capture. |
| D-006 | `rowSelected` #FFB02E to #4A3510, `onRowSelected` #1A1208 to #FFC85A. Hand-computed: text pair about 7.4:1, amber icons on the row about 6.0:1. |
| D-008 | Not fixable in skin data. Needs renderer CSS to move the "Show waveform" toggle off the VU dial. |

## Remaining weaknesses

- Analog current row is now a dark amber tint, not a bright bar. It keeps the accent bar, bold title and "Now playing" label. Hover (55% mix of `rowSelected`) needs a new capture.
- Analog at 880x600 has little slack: the current row is 50 px (three lines) against 36 px for other rows.
- The Analog `dial-vu` fills its whole panel, so any overlay in the lower right covers the R scale.
- Morgul row icons on non-current rows are dim, and its transport buttons are small next to the plaque.
- Both skins share the same region set and component structure. They differ in geometry, not in behavior.
