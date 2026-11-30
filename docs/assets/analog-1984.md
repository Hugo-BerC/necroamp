# Analog 1984: asset license and register

All files under `assets/` in this directory, and `skin.json`, are original works created for NecroAmp.

- Author: NecroAmp contributors. The artwork is hand-authored SVG source (geometry, gradients and SVG filters) written by an AI coding assistant inside Kiro, under the project owner's direction. No image-generation model, stock library, scan, photograph or third-party file was used or copied.
- License: MIT, the same license as the NecroAmp repository (see the root `LICENSE`).
- Third-party content: none. No fonts, sounds, bitmaps or textures are bundled. Typography uses font family names that resolve to fonts already installed on the user's system (Segoe UI, Helvetica Neue, Arial, Consolas, Menlo, DejaVu Sans Mono, Bahnschrift, DIN Alternate). No font file is distributed.
- Trademarks: none. No brand names, logos, model names or product styling of any real equipment maker, and nothing from Winamp or any other player skin. Text inside artwork is limited to generic meter scale marks (`VU`, `dB`, `L`, `R`, `-20` to `+3`).
- Procedural textures (brushed aluminum, anodized panel, wood grain) are generated at render time from SVG `feTurbulence` filters with fixed seeds. They contain no sampled imagery.

Provenance of AI-assisted artwork is an open project decision (`structure.md`, open decision 14). This file records the facts above. It does not record a human decision on that point.

## Register

Author for every row: NecroAmp contributors. Source: original, authored in this repository. License: MIT.

| Manifest key       | Path (under `skins/analog-1984/`)      | Use                                                        | Notes                                                                             |
| ------------------ | -------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `preview`          | `assets/preview.svg`                   | Skin picker preview (320 by 200)                           | Schematic of the rack layout                                                      |
| `brushed-aluminum` | `assets/textures/brushed-aluminum.svg` | `surfaces.app` tile (256 px)                               | Gradient plus two `feTurbulence` streak layers, `stitchTiles` for a seamless tile |
| `dark-panel`       | `assets/textures/dark-panel.svg`       | Panel and title bar tile (128 px)                          | Anodized black with fine noise                                                    |
| `dot-matrix`       | `assets/textures/dot-matrix.svg`       | LCD surface tile (8 px)                                    | Faint amber dots                                                                  |
| `wood-cheek`       | `assets/decor/wood-cheek.svg`          | Left and right cheeks, decor (14 by 1400)                  | Grain from `feTurbulence`, `preserveAspectRatio="none"`                           |
| `screw`            | `assets/decor/screw.svg`               | Four corner screws, decor                                  | Phillips head                                                                     |
| `lamp-glow`        | `assets/decor/lamp-glow.svg`           | Amber lamp glow over the VU meter, `screen` blend, `pulse` | Motion off under `prefers-reduced-motion` (engine)                                |
| `art-placeholder`  | `assets/decor/art-placeholder.svg`     | Artwork placeholder                                        | Generic vinyl record, no text                                                     |
| `frame-silver`     | `assets/frames/frame-silver.svg`       | Nine-slice machined bezel (slice 8)                        | `panel`, `panel-slim`, `chassis`                                                  |
| `frame-display`    | `assets/frames/frame-display.svg`      | Nine-slice recessed display bezel (slice 8)                | `panel-lcd`, `panel-viz`, `art-bezel`                                             |
| `knob-cap-volume`  | `assets/controls/knob-cap-volume.svg`  | Volume knob cap                                            | Knurled silver rim, black machined face                                           |
| `knob-cap-gain`    | `assets/controls/knob-cap-gain.svg`    | Preamp knob cap                                            | Brass collar, black face                                                          |
| `btn-key`          | `assets/controls/btn-key.svg`          | Hardware key face                                          | Transport, window and toolbar keys                                                |
| `btn-key-lit`      | `assets/controls/btn-key-lit.svg`      | Checked state of toggle keys                               | Amber lamp strip                                                                  |
| `btn-play`         | `assets/controls/btn-play.svg`         | Play and mute face                                         | Silver ring, black disc                                                           |
| `btn-play-lit`     | `assets/controls/btn-play-lit.svg`     | Checked state of play and mute                             | Amber ring                                                                        |
| `fader-track`      | `assets/controls/fader-track.svg`      | EQ fader slot                                              |                                                                                   |
| `fader-cap`        | `assets/controls/fader-cap.svg`        | EQ fader thumb                                             | Ribbed silver cap, black center line                                              |
| `slot-horizontal`  | `assets/controls/slot-horizontal.svg`  | Seek bar slot                                              |                                                                                   |
| `switch-plate-off` | `assets/controls/switch-plate-off.svg` | Bypass lever plate, off                                    |                                                                                   |
| `switch-plate-on`  | `assets/controls/switch-plate-on.svg`  | Bypass lever plate, on                                     | Amber slot glow                                                                   |
| `dial-vu`          | `assets/controls/dial-vu.svg`          | Twin VU dial behind the needle canvas (400 by 200)         | Pivots at 25 % and 75 % of width, 95 % of height, to match `drawNeedles`          |
| `icon-play`        | `assets/icons/play.svg`                | `play` icon                                                | Cream glyph, dark offset shadow                                                   |
| `icon-pause`       | `assets/icons/pause.svg`               | `pause` icon                                               |                                                                                   |
| `icon-stop`        | `assets/icons/stop.svg`                | `stop` icon                                                |                                                                                   |
| `icon-previous`    | `assets/icons/previous.svg`            | `previous` icon                                            |                                                                                   |
| `icon-next`        | `assets/icons/next.svg`                | `next` icon                                                |                                                                                   |

Icons not listed (shuffle, repeat, repeat-one, volume, mute, open, clear, window buttons) use the app's trusted built-in glyphs in `currentColor` (`text` token).

## SVG safety self-check

Written against ADR 0010 and `src/main/skins/svg-safety.ts`: only allow-listed elements and attributes, one root with `xmlns`, no comments, `style`, `class`, script, `foreignObject`, `image`, SMIL or external reference. Every `url(#id)` and `href="#id"` targets an id in the same file. `numOctaves` is at most 3 and `stdDeviation` at most 3.

## Contrast (WCAG 2.x, computed from the manifest tokens)

| Pair                                                     | Ratio             | Threshold |
| -------------------------------------------------------- | ----------------- | --------- |
| `text` #EDE6D6 on `appBg` #141210                        | 15.0              | 4.5       |
| `text` on `surface` #1C1915                              | 14.1              | 4.5       |
| `text` on `surfaceRaised` #2B2722                        | 11.9              | 4.5       |
| `text` on `surfaceInset` #0B0907                         | 15.9              | 4.5       |
| `textMuted` #B4AC9A on `surface`                         | 7.8               | 4.5       |
| `textMuted` on `appBg`                                   | 8.3               | 4.5       |
| `displayText` #FFB02E on `displayBg` #0F0A04             | 10.8              | 4.5       |
| `onAccent` #1A1208 on `accent` #FFB02E                   | 10.1              | 4.5       |
| `onRowSelected` #FFC85A on `rowSelected` #4A3510         | 7.4               | 4.5       |
| `accent` #FFB02E (row icons) on `rowSelected` #4A3510    | 6.0               | 3.0       |
| `text` on `rowAlt` #231F1B                               | 13.2              | 4.5       |
| `focus` #7FD8FF on `appBg` / `surface` / `surfaceRaised` | 11.7 / 11.0 / 9.3 | 3.0       |
| `accent` on `surface`                                    | 9.6               | 3.0       |

Focus is a cool cyan ring, deliberately outside the amber family, so it never reads as a lit lamp or a checked state.

Text over artwork: all text sits on dark panels or the dark title bar. The brushed-aluminum app surface (mid silver, about #A0A4A9) shows only in gutters between panels and carries no text. VU scale marks are #2A1B08 on warm cream (about 9:1) and are decorative; the needle (#1A0F05) is drawn on the same cream.

## Layout fit

Window minimum 880 by 600, title bar 30, gap 8, padding 14.

- Base variant: columns 148 + fr + 260 + 140 need 600 px. Rows 76 + 56 + 64 + 196 + minmax(110) need 562 of 570 px.
- Wide variant (from 1280 px): the playlist moves to a fifth column (minmax 340) beside the rack; columns need 948 px.
- The visualization cell is 260 by 140, so the inner screen (after a 6 px bezel and 4 px inset) is about 240 by 120, the 2:1 ratio of `dial-vu`.

## Identity versus Morgul Revenant

Background: brushed silver gutters with walnut cheeks and screws, against carved stone. Controls: circular play disc, rounded hardware keys, rotary knobs for volume and preamp, ribbed faders with tick scales, a lever bypass, against diamonds, arches and segmented green bands. Materials: aluminum, anodized black, brass, wood. Typography: uppercase monospace LCD text and seven-segment amber time, against serif small caps. Layout: a stacked stereo rack (source row, transport row, full-width graphic EQ, deck playlist) with a twin VU meter at upper right. Visualization: VU needles by default with a waveform toggle.
