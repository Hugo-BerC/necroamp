# Morgul Revenant: provenance, register entry and contrast report

This file holds the content intended for `docs/assets/morgul-revenant.md`. That path was blocked by a write permission rule during this step (agent profile deny on `**` outside the allowed scope). Move or copy this file there, then merge the table into `docs/assets.md`. The bundled-skin test expects every declared asset path in `docs/assets.md`, so the full path list is below.

## Provenance and license (all assets)

| Field                             | Value                                                                                                                                                                    |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Author                            | NecroAmp contributors (SVG source written by an AI coding agent, Kiro art-director role)                                                                                 |
| Source                            | Hand-written SVG in this repository. Procedural textures from `feTurbulence`, gradients and vector shapes. No raster input, no third-party material, no fonts, no sounds |
| License                           | MIT (repository `LICENSE`)                                                                                                                                               |
| Tool and date                     | Kiro agent session, Skin Engine milestone. The agent has no clock access, so the date is the commit date of the introducing commit                                       |
| Human decision (open decision 14) | Not separately recorded. The owner's mandate for the milestone authorizes "original artwork". The owner should confirm the AI-authored provenance before release         |
| Fonts                             | None bundled. System font names only, referenced by `skin.json`                                                                                                          |

## Asset table

| Path                                                           | Type | Role                   |
| -------------------------------------------------------------- | ---- | ---------------------- |
| `skins/morgul-revenant/assets/textures/stone-tile.svg`         | svg  | Masonry tile           |
| `skins/morgul-revenant/assets/textures/iron-tile.svg`          | svg  | Iron plate tile        |
| `skins/morgul-revenant/assets/textures/void-tile.svg`          | svg  | Dark grain tile        |
| `skins/morgul-revenant/assets/backgrounds/vault.svg`           | svg  | App background         |
| `skins/morgul-revenant/assets/backgrounds/vis-bg.svg`          | svg  | Visualization backdrop |
| `skins/morgul-revenant/assets/backgrounds/titlebar-tile.svg`   | svg  | Title bar pattern      |
| `skins/morgul-revenant/assets/backgrounds/titlebar-shade.svg`  | svg  | Title text shade       |
| `skins/morgul-revenant/assets/backgrounds/art-placeholder.svg` | svg  | Artwork placeholder    |
| `skins/morgul-revenant/assets/preview.svg`                     | svg  | Picker preview         |
| `skins/morgul-revenant/assets/frames/frame-carved.svg`         | svg  | Nine-slice border      |
| `skins/morgul-revenant/assets/frames/frame-plaque.svg`         | svg  | Nine-slice border      |
| `skins/morgul-revenant/assets/frames/frame-arch.svg`           | svg  | Nine-slice border      |
| `skins/morgul-revenant/assets/frames/frame-window.svg`         | svg  | Window border          |
| `skins/morgul-revenant/assets/controls/face-diamond.svg`       | svg  | Button face            |
| `skins/morgul-revenant/assets/controls/face-diamond-lit.svg`   | svg  | Button face            |
| `skins/morgul-revenant/assets/controls/face-play.svg`          | svg  | Button face            |
| `skins/morgul-revenant/assets/controls/face-play-lit.svg`      | svg  | Button face            |
| `skins/morgul-revenant/assets/controls/face-hex.svg`           | svg  | Button face            |
| `skins/morgul-revenant/assets/controls/face-hex-checked.svg`   | svg  | Button face            |
| `skins/morgul-revenant/assets/controls/face-slab.svg`          | svg  | Button face            |
| `skins/morgul-revenant/assets/controls/face-lancet.svg`        | svg  | Button face            |
| `skins/morgul-revenant/assets/controls/groove-h.svg`           | svg  | Slider track           |
| `skins/morgul-revenant/assets/controls/groove-v.svg`           | svg  | Slider track           |
| `skins/morgul-revenant/assets/controls/thumb-diamond.svg`      | svg  | Slider thumb           |
| `skins/morgul-revenant/assets/controls/thumb-bar.svg`          | svg  | Slider thumb           |
| `skins/morgul-revenant/assets/controls/switch-on.svg`          | svg  | Switch art             |
| `skins/morgul-revenant/assets/controls/switch-off.svg`         | svg  | Switch art             |
| `skins/morgul-revenant/assets/decor/mist-a.svg`                | svg  | Decor                  |
| `skins/morgul-revenant/assets/decor/mist-b.svg`                | svg  | Decor                  |
| `skins/morgul-revenant/assets/decor/ward-ring.svg`             | svg  | Decor                  |
| `skins/morgul-revenant/assets/icons/play.svg`                  | svg  | Icon                   |
| `skins/morgul-revenant/assets/icons/pause.svg`                 | svg  | Icon                   |
| `skins/morgul-revenant/assets/icons/stop.svg`                  | svg  | Icon                   |
| `skins/morgul-revenant/assets/icons/previous.svg`              | svg  | Icon                   |
| `skins/morgul-revenant/assets/icons/next.svg`                  | svg  | Icon                   |
| `skins/morgul-revenant/assets/icons/shuffle.svg`               | svg  | Icon                   |
| `skins/morgul-revenant/assets/icons/repeat.svg`                | svg  | Icon                   |
| `skins/morgul-revenant/assets/icons/repeat-one.svg`            | svg  | Icon                   |
| `skins/morgul-revenant/assets/icons/volume.svg`                | svg  | Icon                   |
| `skins/morgul-revenant/assets/icons/mute.svg`                  | svg  | Icon                   |
| `skins/morgul-revenant/assets/icons/open.svg`                  | svg  | Icon                   |
| `skins/morgul-revenant/assets/icons/clear.svg`                 | svg  | Icon                   |
| `skins/morgul-revenant/assets/icons/minimize.svg`              | svg  | Icon                   |
| `skins/morgul-revenant/assets/icons/maximize.svg`              | svg  | Icon                   |
| `skins/morgul-revenant/assets/icons/restore.svg`               | svg  | Icon                   |
| `skins/morgul-revenant/assets/icons/close.svg`                 | svg  | Icon                   |

46 assets, all SVG, each well under the 256 KB `svgBytes` limit and within the 96 asset limit.

## SVG safety self-check

Written by hand and inspected by reading. Not machine-validated, because this role cannot run commands.

- Elements used: `svg`, `defs`, `g`, `path`, `rect`, `circle`, `ellipse`, `polygon`, `linearGradient`, `radialGradient`, `stop`, `filter`, `feTurbulence`, `feColorMatrix`.
- No `script`, `foreignObject`, `style`, `image`, `use`, `a`, `text`, `title`, comments, XML declaration or DOCTYPE.
- No `on*` attributes, no `href`, no `@import`. The only absolute-looking string is the required `xmlns="http://www.w3.org/2000/svg"` namespace on each root.
- The only references are `fill="url(#id)"` and `filter="url(#id)"` fragments to elements inside the same file.
- At most 4 filter primitives per file, far fewer than 5000 elements, nesting depth below 4.

## Design summary (content for the art bible)

The art bible belongs in `docs/design/morgul-revenant.md`, outside this step's write scope.

**Identity.** A ruined cathedral-fortress seen from its nave: cut stone, riveted iron, lancet arches, a faint rose-window glow. Spectral green is the only light source, so lit things are the interactive state.

**Geometry.** Diamond runes for actions, a larger diamond for play, hexagons for toggles, lancet arches for window buttons, stone slabs for toolbar buttons, diamond slider thumbs, an iron bar thumb for the preamp, a bolt latch for EQ bypass. Square-cut frames with chamfered corner finials. Radii 1 to 3 px.

**Materials.** `stone` (masonry tile, engraved frame) for the equalizer. `iron` (plate with rivets) for transport, seek and volume. `well` (near-black grain) for displays. `plaque` (heavier frame) for track info. The playlist uses the darkest surface.

**Typography.** Display: serif small-caps, 0.06 em tracking (`Palatino Linotype`, `Book Antiqua`, `Palatino`, `Georgia`) for the track title and region headings. Text: `Segoe UI` stack for dense data. Numbers: `Cascadia Mono` stack. Blackletter is not used because no licensed font file is available (open decision 14). It can be added later as a `woff2` asset with a license record.

**Layout.** Vertical and asymmetric: a 264 px left column (arched artwork, then transport) and a flexible right column (plaque, visualization, seek and volume). Playlist and equalizer share the lower band, with a slim status strip. Two variants: base (from 880 px) and wide (from 1180 px). Minimum window 880 by 640, preferred 1180 by 760. Base fit: columns 264 + 250 + 320 + 2 gaps of 8 + 2 paddings of 12 = 874 px (limit 880). Rows 96 + 96 + 68 + 250 + 28 + 4 gaps of 8 + 2 paddings of 12 = 594 px (limit 640 - 36 = 604).

**Motion.** Mist layers `drift`, the ward ring over the artwork `pulse`. Both are trusted engine keyframes and stop under `prefers-reduced-motion`. The static equivalent is the same art, still. Button transitions are 140 ms and are removed by the engine under reduced motion.

**State clarity (not color alone).**

| State          | Treatment                                                                    |
| -------------- | ---------------------------------------------------------------------------- |
| Hover          | Lit face (bright ring, larger vertex studs), brightness, glow                |
| Pressed        | Darker, moves down 1 to 2 px                                                 |
| Checked toggle | Different face: filled hexagon with side pips and thick top and bottom bars  |
| Disabled       | Dimmed to 50 percent plus the engine's dashed outline                        |
| Focus          | Engine ring from tokens, 3 px `#FFE9A8`, 2 px offset                         |
| Bypass switch  | Bolt position (left or right), three lit pips versus two dim, glowing socket |

**Difference from Analog 1984.** Dark and organic: stone and iron, green light, vertical composition, diamond and hexagon controls, serif small-caps, segmented glowing spectrum and segmented EQ sliders. Analog 1984 is brushed aluminum with amber light, rotary knobs, a horizontal rack, seven-segment displays and needle meters.

## Contrast report

Method: WCAG 2.x relative luminance from sRGB hex, ratio = (L1 + 0.05) / (L2 + 0.05). Computed by hand and rounded. The engine's semantic validation repeats the token checks (contract section 6, item 7). qa-engineer should confirm with `contrastRatio`.

| Pair                                                          | Ratio     | Threshold | Result         |
| ------------------------------------------------------------- | --------- | --------- | -------------- |
| `text` #DEE8D4 on `appBg` #080D0A                             | 15.5      | 4.5       | pass           |
| `text` on `surface` #18251E                                   | 12.6      | 4.5       | pass           |
| `text` on `surfaceRaised` #1F3027                             | 11.0      | 4.5       | pass           |
| `text` on `surfaceInset` #0D140F                              | 14.8      | 4.5       | pass           |
| `text` on `rowAlt` #101A14                                    | 14.1      | 4.5       | pass           |
| `textMuted` #A3B898 on `surface`                              | 7.5       | 4.5       | pass           |
| `textMuted` on `appBg`                                        | 9.2       | 4.5       | pass           |
| `displayText` #B6E88A on `displayBg` #050A07                  | 14.2      | 4.5       | pass           |
| `onAccent` #080D0A on `accent` #6A9250                        | 5.5       | 4.5       | pass           |
| `onRowSelected` #F2F8EA on `rowSelected` #2F5A33              | 7.4       | 4.5       | pass           |
| `text` on `rowSelected`                                       | 6.3       | 4.5       | pass           |
| `focus` #FFE9A8 on `appBg`                                    | 16.3      | 3         | pass           |
| `focus` on `surface`                                          | 13.2      | 3         | pass           |
| `focus` on `surfaceRaised`                                    | 11.6      | 3         | pass           |
| `focus` on `surfaceInset`                                     | 15.5      | 3         | pass           |
| `accent` #6A9250 on `surface` (control indicator)             | 4.4       | 3         | pass           |
| `borderControl` #6A9250 on `surface` (control boundary)       | 4.4       | 3         | pass           |
| `glow` #B6E88A on `surfaceInset` (lit segments)               | 13.3      | 3         | pass           |
| `danger` #E0705C on `surface`                                 | 5.0       | 4.5       | pass           |
| `textDisabled` #66786B on `surface`                           | 3.4       | exempt    | informational  |
| Icon #DEE8D4 on lit diamond center (about #2C5238)            | about 7   | 3         | pass           |
| Slider thumb edge #DEE8D4 on groove #070C09                   | about 16  | 3         | pass           |
| `textMuted` on status strip under mist (estimated worst case) | about 5.4 | 4.5       | pass, estimate |

Notes:

- `borderSubtle` #354C3D is decorative only (about 1.7:1 on `surface`). No meaning rests on it alone.
- No text sits on artwork. Track plaque text uses the `well` surface.
- Mist layers are at most 22 percent opacity in `screen` blend over dark surfaces, which raises background luminance by roughly 0.03.
- Not verified: rendered pixels. qa-engineer samples the Playwright screenshots.

## Gaps found (manifest and renderer)

1. `src/shared/skins/svg-safety.ts` did not exist when this skin was written, so the SVG element allowlist is unknown. If it rejects `filter`, `feTurbulence`, `feColorMatrix`, `radialGradient` or `polygon`, the textures need rework. The list of elements used is above.
2. `src/shared/skins/semantic.ts` exports only the issue codes, not `validateSkinSemantics`. The contract checks were verified by hand only.
3. Skin icons are CSS `background-image`, so each has one fixed color (#DEE8D4). A manifest cannot recolor icons per state. The brightness filter covers disabled for now.
4. Segmented slider fill is drawn from the lower edge, so a bipolar EQ band lights from the bottom rather than from the 0 dB center.
5. `GraphicButton` stretches the face with `background-size: 100% 100%`. `face-slab` is a pure gradient so text toolbar buttons do not distort it.
6. Region frame `inset` and nine-slice `width` may add up. The base layout assumes both fit inside the region box. If they add outside it, the transport row (68 px) is too tight for the 46 px play button.
7. `transport.arrangement: "cluster"` and `seek.timePlacement: "above"` semantics were not yet in the renderer. The layout assumes six buttons fit in 264 px and the time readout stacks above the seek slider.
8. No licensed blackletter font is available. Adding one needs an owner decision (open decision 14).
