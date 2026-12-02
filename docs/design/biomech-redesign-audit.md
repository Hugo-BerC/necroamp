# Biomechanical Nightmare: redesign audit

Base commit: `2201de3`. Two read-only audits (art direction and frontend engineering) are merged here. Nothing was run or rendered. Items marked **(computed)** are layout arithmetic and need an in-browser check. Items marked **verify** were not opened as files. `skin.json` is `skins/biomechanical-nightmare/skin.json`.

Audit coverage: the art audit read `skin.json`, the first 150 lines of `art-src/.../scenes.mjs`, the 1180x760 screenshot and the asset listings. It did not open individual WebPs, `frames.mjs`, `controls.mjs`, the build script or the contract docs. The 880x640 and 1600x1000 screenshots were not inspected.

## 1. Engine limits

No engine limit blocks 40-48 px main controls with a larger play/pause button.

- Button `width`/`height` accept 20-96 (`src/shared/skins/manifest.ts:156`). `iconScale` accepts 0.3-0.9 (`:167`).
- `controlSize` (range 28-56, `:89`) only feeds `--na-control-size`, a fallback used by `graphic-button.module.css:7` when `--na-btn-w` is unset. Every skin button sets an explicit size, so it caps nothing.
- Other skins already ship large controls:

| Skin | Transport and play buttons |
|---|---|
| Analog 1984 | key 46x34, play 46x46 |
| Necrotic Laboratory | rivet 40x40, bulb 66x66 |
| Morgul Revenant | rune-play 56x61 |

- Asset budgets have headroom: 64 of 96 assets, 1.33 MB of 24 MiB, about 2.6 Mpx of 64 Mpx, largest file 212 KB of 3 MiB, largest side 2400 of 4096, 6 of 8 button styles, 12 of 16 surfaces. The artwork contract's 51 assets (12.78 MiB, about 8.8 Mpx) fit.

The blockers are in this skin's manifest:

- **Transport width.** Transport sits in column 1 (250 px at base, 330 px at >=1000). The `iron` surface has a 10 px frame and the region a 2 px inset, leaving 226 px. Current content (3x28 + 52 + gaps, plus 3x28 + 2x1) is about 225 px. With 44 px prev/stop/next, a 56 px play and 40 px open/shuffle/repeat, controls need about 308 px; with 8-12 px gaps and focus-ring room about 340 px plus about 24 px of frame and inset. Neither column width suffices. **(computed)**
- **Transport height.** The row is 72 px (80 px at >=1180). After the 10 px frame and 2 px inset, 48 px (56 px) remains. 48 px buttons fit; a 56+ px play does not. **(computed)**
- **Focus ring clipped.** `region-frame.module.css:30` sets `overflow: hidden` on the region body. The focus ring is 3 px with a 2 px offset (`skin.json:~318`, `graphic-button.module.css:159-160`). Buttons sit within 2 px of the edge, so outer rings are clipped. The 52 px play button fills the full 52 px height, so its top and bottom ring is fully cut. The 1 px transport gap (`skin.json:1397`) lets rings overlap neighbours. `gap` allows up to 24 (`manifest.ts:304`). **(computed)**

Fix without an engine change: rework `layout.variants` (for example a full-width transport row such as `["transport","transport","volume"]` with seek on its own row, or column 1 at 360 px or more), raise the transport row to 88-96 px, use a gap of 8 px or more, set transport `inset` to 8 px or more, and set `window.minSize.height` to at most 700 (`manifest.ts:385`) if row minimums require it.

Optional, backward-compatible engine changes (not required):

- `components.transport.openButton?: styleKey`, falling back to `toggleButton`. Open currently shares `toggleButton` with shuffle and repeat (`player-regions.tsx`). Touches `src/shared/skins/manifest.ts` and `docs/design/skin-manifest.md` (shared-ownership policy). `schemaVersion` stays 1 and other skins are unaffected. The 8-style cap (`limits.ts:18`) is not at risk.
- `components.playlist.rowButtonSize?`, because row action buttons are hard-coded 20x20 in CSS.
- A duration prop in track info (renderer change).
- Focus ring clipping: `overflow: clip` with `overflow-clip-margin` on `[data-part='body']`. This affects every skin, so prefer the manifest fix.
- Fill-art sizing against the padding box in `slider.module.css:179-182`. This changes raster fills for every skin; check Analog, Morgul and Necrotic first.

## 2. Findings per reported problem

### 2.1 Playback buttons small, confusing, hard to recognise

- **Sizes.** `controls.buttons.socket` is 28x28 with `iconScale: 0.52` (glyph about 14.6 px). `eye-play` is 52x52 with `iconScale: 0.4` (about 21 px). Prev/stop/next, toggles and mute are 28x28 (`skin.json:647-770`). Window buttons are 26x26 (`:843`). The brief asks for 40-48 px. Rendered icon size is `min(w,h) x iconScale` (`graphic-button.module.css:59-62`), and the glyph sits inside a 24-unit viewBox, so it is smaller still.
- **Spacing and room.** `components.transport.gap` is 1. The transport region is a 72-80 px row inside `frame-transport` (10 px border), so there is no room to grow (section 1).
- **Play/pause art.** `play-core-{normal,hover,pressed,playing,disabled}` is an eye-socket face. In the screenshot the pause state is a dot grid that does not read as pause, and no clear play triangle shows. The manifest describes an "eye-socket pause button".
- **Icon SVGs.** `assets/icons/play.svg` draws two dark vertical hairlines inside the triangle. `pause.svg` draws three horizontal rib lines across each bar. Both use fixed `#E3EBE5` fills, which CSS cannot recolour in a background-image, so they read as noise at 15-20 px. A skin icon replaces the built-in glyph (`icon.tsx`), which is why the clean built-in glyphs are unused.
- **Other faces.** Prev/Stop/Next and toggles use `transport-*.webp` and `toggle-*.webp`: dark circles with a grey-green ring on dense tube texture, low-contrast glyphs, no distinct lit state. All faces are 64x64 shown at 28 px (about 2.3x downscale).
- **Eject looks like a toggle.** Open, shuffle and repeat share the `toggle` style (`skin.json:726`). Window buttons (`win`, 26 px) reuse `transport-*` faces, so they look like transport buttons.
- **States.** All styles use `glow` 0.1 / 0.5 / 0.25 / 0 and `offsetY: 1` on press. Hover and checked use the same asset (`transport-hover`), so checked cannot be told from hover. Hover is brightness 1 plus glow 0.5 and pressed is brightness 1 plus 1 px offset, so state changes are small apart from the swapped face.
- **Disabled.** `aria-disabled` dims and hatches the border (`graphic-button.module.css:140-155`). For `free` or `border: false` buttons the hatched face is hidden (`:101-107`), leaving brightness 0.6 and the `-disabled` face.
- **Works today.** `playingFace` is wired (`graphic-button.module.css:109-111`, `player-regions.tsx`).

### 2.2 Decorative skull poor and cartoonish

- `decor-skeletal-top.webp` (472x108 shown at 236x54, layer above, anchor top centre, z-index 3, `skin.json:231,235,1278`) is an insectoid head with antennae, two eyes and a cranium. `decor-skeletal-bottom.webp` (176x26, anchor bottom, offsetY -8, `skin.json:1291`) is a smaller copy of the same motif.
- Both are low-resolution bitmaps pasted over the frame in a symmetrical mascot pose, not part of the chassis. The top one overlaps the first region row (26 px row + 20 px padding vs 54 px) and covers frame and track-info; the bottom one sits over the status row.
- Decor uses `background-size: 100% 100%` (`decor-layers.module.css:7`) at fixed pixel sizes. `sizing` is unused, so the default is stretch.
- Items to remove (face-like or skull-like):
  1. `decor-skeletal-top` and its layout entry.
  2. `decor-skeletal-bottom` and its layout entry.
  3. `play-core-*.webp` (5 files) and the `eye-play` button (rename).
  4. `thumb-preamp-vertebra.webp` (skeletal naming) unless redrawn as a neutral cap.
  5. `overlay-artwork-membrane.webp` (content unverified).
  6. `mat-organic-bone.webp`.
  7. The `skin.json` `description`, which mentions "vertebrae", "spine-rod faders", "bulb thumbs" and an "eye-socket pause button".
  8. Generator code for items 1-3 in `art-src/biomechanical-nightmare/frames.mjs` and `controls.mjs` (not opened; verify).
  9. Check `frame-artwork.webp` and the other frames for hidden eye or skull motifs (verify).
- References to update: `LICENSE-ASSETS.md`, `docs/design/biomechanical-visual-overhaul.md` ("skull or insectoid ornament"), `docs/design/biomechanical-artwork-contract.md/.json` (both listed as `req` decor), `docs/assets.md`, and `bundled-skins.integration.test.ts` if it pins asset counts (qa-engineer owns tests).

### 2.3 Excessive repetition of textures, rivets, tubes and frames

- **Frames.** Every panel uses a 9-slice bitmap frame with the same look: `frame-window` (24 px), `frame-equalizer` (16, via `stone`), `frame-transport` (10, via `iron`), `frame-playlist` (12 and 16, via `plaque` and `playlist`), `frame-artwork` (20), `frame-visualizer` (14). All use `repeat: "round"` (`skin.json:400,434,468,507,542,572,623`), which tiles the chain/rivet motif along edges. The contract says `frame-transport` should use `repeat`. No frame sets `outset`.
- **Shared frame assets.** `frame-transport` frames transport, seek and volume as three separate `iron` boxes (`skin.json:1362,1367,1372`). `frame-playlist` frames both `plaque` (track info) and `playlist` (`:454`, `:528`). All six frames are 256x256.
- **Double frame on the visualizer.** The region surface is `vis` and the inner screen applies `vis` again (`skin.json:1357`, `visualizer-region.tsx:26,42`), drawing a second nine-slice border and a second `bg-visualizer`.
- **Nine-slice downscale.** Slices of 32-48 px are shown at 10-24 CSS px (about 2.5-4x downscale). The contract asks for slice/2 (40 to 20); the manifest uses 40 to 12/16 for playlist, plaque and vis and 32 to 10 for transport. Corners become unreadable and the 176 px edge strip turns into a pattern.
- **Window frame.** `window-frame` is 24 px on all four sides, applied to `.window`, which contains the title bar and shell (`app-shell.tsx:315-334`). The shell loses 48 px in width and height. At 880x640 the grid needs 582 px of height (502 row minimums + 40 gaps + 40 padding) but 554 px remains (640 - 48 - 38), so the bottom row may clip. **(computed; check `tests/e2e/skin-engine.spec.ts`)**
- **Textures.** `mat-*` textures (512x512 shown as 256 px tiles) repeat on every surface at opacity 0.28-0.4 (`size: tile`). `mat-ribbed-machinery` is on `stone` and `iron` (and fills the EQ lower half); `mat-dark-membrane` is on five surfaces (`vault`, `playlist`, `well`, `status` and another), so tile boundaries show.
- **Tubes elsewhere.** `track-eq-vertical`, `track-seek`, `track-volume` use the same ribbed tube look. `decor-*` layers add more tubes at 0.6-0.7 opacity. `bg-app` draws 40 random pipes (`scenes.mjs`: `pipes(W, H, 101, 40, 0.95)`). `scenes.mjs` generates shapes procedurally (seeded curves, `tube()`), producing uniform noise without composition.

### 2.4 Green marbled texture feels artificial and dated

- `mat-organic-bone.webp` and `mat-dark-membrane.webp` are procedural turbulence textures with a cyan-green ramp. They show as turquoise marbling behind the artwork and playlist toolbar. They tile at 256 px and repeat visibly. `plaque` uses `mat-organic-bone` with `blend: soft-light`, which raises saturation.
- `bg-artwork-placeholder.webp` is a marbled green fill. The artwork slot in the screenshot shows an RGB gradient test image, a placeholder that clashes with the palette.
- The palette is mid-saturation teal (`glow #6FE0B0`, `rowSelected #1F5C47`, frames around #3f7a6e), closer to turquoise than the brief's emerald, and not localised.

### 2.5 No visual hierarchy

- Every region gets a framed panel of about equal weight and brightness: artwork, track info, visualizer, playlist, EQ, transport. The EQ is the largest bright area and dominates over the track display.
- The visualizer is a short strip (about 100 px) using the same tunnel art as the app background; the bars are barely visible. The transport is the smallest region and no brighter than the rest.
- The title block ("CRYPT BELLS") is framed like the others. `shadow` values (`deep`, `raised`, `halo`, `inset`) are applied to same-level panels, so depth and scale rank nothing.

### 2.6 Functional controls blend with decoration

- Sliders, thumbs and buttons use the same tube/rivet vocabulary as frames and decor. EQ tracks are ribbed tubes with rivet caps like the surrounding frame. Thumbs (`thumb-eq-fader`, `thumb-volume`, about 24 px green orbs) look like frame rivets.
- Window buttons reuse transport faces. The play button is the only unique shape, and it is one of the problem assets.
- Controls and decoration share palette, texture density and glow level, with decor at 0.6-0.7 opacity behind controls.

### 2.7 Overall amateur look

- Causes: low-resolution baked bitmaps for everything including frames; procedural noise instead of authored form; the same motif on every region; a mascot-like head; uniform glow on every state; no consistent light source or material logic; two tunnel scenes (`bg-app`, `bg-visualizer`) that are the same image at two scales.
- The result is industrial and pipe-heavy rather than organic. The organic quality comes only from green tint and wobbly pipes, with no sculpted ribs, spine curves or integrated conduits.
- The manifest has no slot for a chassis or hero element. Decor is only anchored overlays, so integrated ornament needs either an engine addition or a larger single background (frontend-engineer to confirm).

## 3. Component findings

### 3.1 Equalizer: lower half empty

- `.board { max-height: 280px }` (`equalizer-view.module.css:47`) caps the faders. The region spans rows 2-4; at 1180x760 that is about 458 px, leaving 330 px or more for a 280 px board, so about 60-150 px of the panel is empty. **(computed)**
- `showValues: false` (`skin.json:1435`) hides gain readouts; only scale and frequency labels show.
- The `eq-band` track is `thickness: 12` with frame widths 4 px (left/right) and 12 px (top/bottom), leaving a 4 px wide padding box. The fill art (24x600, `center bottom / 100% auto`, `slider.module.css:182`) scales to 4 px wide and about 100 px tall, no-repeat, so the lit fill stops short on tall columns. **(computed)**
- Preamp is separated only by a 1 px `.divider` (`equalizer-view.module.css:~120`). The 24 px thumb is drawn over a 12 px rail.
- The lower half is filled with `mat-ribbed-machinery`.

### 3.2 Playlist

- Alternate rows `rowAlt #0D1617` on `surfaceInset #0A1111` differ by under 1.1:1, so zebra striping is nearly invisible. Muted row text is 11 px (`size1`).
- Only `data-current` and `:hover` exist (`playlist-view.module.css:95,106`); there is no selected state in the engine. The hover background (rowSelected at 55%) is close to the current-row background. The current row has a 3 px inset accent bar and bold title.
- Row action buttons are hard-coded 20x20 at 0.55 opacity (`:238,246`), a small hit area a skin cannot change.
- The toolbar `plate` style is 28x28 with `toggle-*` faces. Frame, heading, toolbar and header leave about 95 px for the list at 1180x760 (about 2.8 rows of 34). **(computed)**

### 3.3 Spectrum panel

- Double frame (2.3) plus the toggle row (about 20 px) leave a canvas of about 30-45 px at 1180x760 (row about 115 px minus 2x14 frames, 4 px inset and toggle); at the 80 px row minimum almost nothing. **(computed)**
- `visualization.spectrum` is `bars: 32, segmentHeight: 4, grid: false, scanlines: false` (`skin.json:1356-1400`): plain, no depth cue.
- Visualizer shares the 0.9fr row with artwork. Spectrum, waveform and needle modes are engine-supported and unchanged.

### 3.4 Track info typography

- The `plaque` variant (`track-info.module.css:93`) shows the title in a display font (Bahnschrift stack), 18 px, uppercase, 0.1 tracking, centred, with a `3px double` border. Artist and album share a second line separated by `·` at 85% size in muted colour (`:30-45`).
- The component takes no `duration` prop (`track-info.tsx`: title, artist, album); duration appears only in the seek region. Adding it needs a renderer change.
- The row is 96 px (118 at >=1180), about 60 px after frame 12 and inset 6. Long titles only truncate with ellipsis.

### 3.5 Seek and volume

- Each slider is 24 px tall (the 24 px thumb exceeds `thickness: 14`), and the native range input covers it.
- Horizontal fill: the padding box is 6 px tall (14 - 2x4). Fill art 800x28 is drawn `left center / auto 100%` (`slider.module.css:179`), about 171x6 px, no-repeat, so tracks wider than about 170 px are not filled past that point. **(computed)**
- Frame slice 8/28 at width 4/14 is 2x, as the contract wants. A 24 px thumb over a 14 px rail reads as a bead on a thread and looks small next to the 56 px play button.
- The time display sits above the slider (`timePlacement: "above"`, 14 px mono). Seek and volume each have their own 10 px `iron` frame, repeating the box three times in one row.
- The focus ring (3 px + 2 px offset, `slider.module.css:263`) is partly clipped by the region body; insets of 5-6 px mostly fit.

### 3.6 Window frame and controls

- `win` buttons are 26x26 circles with `transport-*` faces (`skin.json:843`). The title bar is 38 px and sits under the 24 px frame strip. `bg-titlebar` is 2400x76 `cover`. On macOS custom buttons are not drawn (native traffic lights, `window-chrome.tsx`).

## 4. Asset grading

Grades from the art audit; frame inner art, `fill-*` files and SVG icons were not opened (verify).

| Asset (slot id) | Grade | Reason |
|---|---|---|
| `decor-skeletal-top` | Remove | Insectoid head at top centre |
| `decor-skeletal-bottom` | Remove | Smaller copy of the same motif |
| `play-core-normal/hover/pressed/playing/disabled` (5) | Remove | Eye-socket face; tiny glyph; pause state is a dot grid |
| `overlay-artwork-membrane` | Remove | Tints and marbles cover art; content unverified |
| `mat-organic-bone` | Remove | Marbled turquoise; skeletal naming |
| `mat-dark-membrane` | Remove | Marbled micro-texture tiled on five surfaces |
| `mat-ribbed-machinery` | Remove | Repeated tube/rib pattern behind EQ and transport |
| `bg-artwork-placeholder` | Remove | Marbled green fill; use a clean dark placeholder |
| `bg-app` | Replace | Random pipes plus tunnel; needs an authored chassis background |
| `bg-visualizer` | Replace | Same tunnel as `bg-app`; needs a plain dark instrument face |
| `bg-titlebar` | Replace | Tube across the title bar; needs a calmer chassis bar |
| `frame-window`, `frame-equalizer`, `frame-transport`, `frame-playlist`, `frame-artwork`, `frame-visualizer` (6) | Replace | Same chain/rivet look everywhere; needs one chassis plus a few thin, distinct panel treatments (inner art unverified) |
| `transport-normal/hover/pressed/disabled` | Replace | Redraw as larger physical keys; window buttons need their own shape |
| `toggle-normal/hover/pressed/checked/disabled` | Replace | Needs a visible lit "checked" state |
| `switch-off`, `switch-on` | Replace | Bypass switch only; redraw in the new language |
| `thumb-eq-fader`, `thumb-volume`, `thumb-seek`, `thumb-preamp-vertebra` | Replace | Look like rivets; "vertebra" implies skeletal shape; need larger, clearer caps |
| `track-eq-vertical`, `track-seek`, `track-volume` | Replace | Ribbed tube rails; need clean, precise rails with ticks |
| `fill-eq-vertical`, `fill-seek`, `fill-volume` | Replace (verify) | Must match new rails and the padding-box geometry in 3.1 and 3.5 |
| `decor-organic-tubes`, `decor-mechanical-tendons`, `decor-exoskeleton` | Replace | More tube art behind controls; use a few authored chassis elements |
| `overlay-luminous-bloom`, `overlay-luminous-streak` | Keep (verify) | Soft light overlays; `breathe` and `sweep` motions need a static fallback; reduce use |
| `preview` | Replace | Regenerate after the redesign |
| `icon-play`, `-pause`, `-stop`, `-previous`, `-next`, `-shuffle`, `-repeat`, `-repeat-one`, `-open` | Replace | Rendered at 14-21 px; redraw as heavier, simpler, high-contrast glyphs (play and pause currently have extra hairlines/ribs) |
| `icon-volume`, `-mute`, `-clear`, `-minimize`, `-maximize`, `-restore`, `-close` | Keep (verify) | Check weight and optical consistency with the new transport set |

Nearly all assets are baked rasters. Prefer SVG for scalable parts and hand-authored WebP only where texture is needed; this also reduces 9-slice stretching at other window sizes.

## 5. Impact on other skins

Manifest-only edits to this skin, and additive optional fields, leave the other four untouched. Shared CSS changes do not.

| Skin | Risk |
|---|---|
| Foundation (`src/renderer/app/skin/foundation-skin.ts`) | First to break on any change to shared button, slider, region-frame, decor or layout CSS |
| Analog 1984 | Affected only by shared CSS changes; uses `chassis`/`panel*` frames without `repeat` or `outset` |
| Morgul Revenant | `cluster` transport, gap 4, 56x61 play; affected by shared button, region-frame or decor CSS |
| Necrotic Laboratory | 66x66 play, three layout variants; same exposure |

Guards: `region-frame.module.css` body overflow affects every skin's focus rings; `decor-layers.module.css` default fit affects stretch behaviour (no skin uses `sizing`). All skins pass `src/main/skins/skin-contrast.test.ts`, `tests/integration/bundled-skins.integration.test.ts` and `tests/e2e/skin-engine.spec.ts` (qa-engineer owns these; token and asset-count changes must keep them green).

## 6. Handoffs

- **Art / skin author:** replace the skull decor, the cluttered play/pause SVGs and the 28 px socket art; re-slice frames at slice/2; give transport, seek, volume, track info and playlist distinct frames; remove the nested `vis` frame; fit fill and thumb art to the geometry in 3.1 and 3.5.
- **Frontend engineer (only if approved):** optional `openButton`, `rowButtonSize`, track-info duration, region-body clip fix, fill-art sizing fix.
- **QA:** update `bundled-skins.integration.test.ts`, `skin-contrast.test.ts` and e2e checks for asset counts, new decor and min-size layout; add property tests for any new schema field.
- **Docs owner:** update `biomechanical-artwork-contract.md/.json` and `biomechanical-visual-overhaul.md`, which still list the skull ornaments.
