# Skin manifest reference (schemaVersion 1)

Source of truth: `src/shared/skins/manifest.ts` (Zod schema), `ids.ts`, `limits.ts`, `asset-path.ts`, `contrast.ts`. Design rationale: ADR 0007 (manifest and layout), ADR 0008 (discovery and assets), ADR 0010 (SVG). Exact implementation contract: `docs/architecture/skin-engine-contract.md`. If this page and the schema disagree, the schema wins.

A skin is a directory with a `skin.json` and static assets. It contains data only. No field holds code, CSS text, HTML or a URL.

## File layout

```
skins/<skin-id>/
  skin.json            manifest (at most 128 KiB)
  assets/...           svg, png, webp, woff2 files
  LICENSE-ASSETS.md    license record for every asset (project rule)
```

The directory name must equal `id`. Bundled skins also have an entry in `docs/assets.md`.

## Strictness

Every object is a Zod `strictObject`. An unknown field anywhere rejects the whole skin. `schemaVersion` must be the number `1`; any other number gives `SCHEMA_VERSION` (status `incompatible`), a non-JSON file gives `JSON_PARSE`.

## Naming rules

| Kind | Rule |
|---|---|
| `id`, asset keys, style keys | `^[a-z][a-z0-9]*(-[a-z0-9]+)*$`, at most 40 characters |
| `name` | plain text, 1 to 48 characters |
| `author` | plain text, 1 to 80 characters |
| `description` | plain text, 1 to 280 characters |
| `license` | plain text, 1 to 64 characters |
| `version` | `major.minor.patch`, each 1 to 4 digits |
| Colors | `#rrggbb` or `#rrggbbaa`. Some fields only accept a color reference (see below) |
| Plain text | no control characters, no `<` or `>` |

The id `foundation` is reserved for the embedded default skin (`RESERVED_ID`).

## Top-level fields

| Field | Type | Purpose |
|---|---|---|
| `schemaVersion` | `1` | Format version |
| `id`, `name`, `version`, `author`, `description`, `license` | strings | Identity |
| `preview` | asset key, optional | Image shown in the skin picker (at most 640 px) |
| `assets` | record key to `{ path, type }` | Declared files |
| `icons` | partial record icon id to asset key | Glyphs for the controls |
| `tokens` | object | Semantic colors, spacing, shape, fonts, motion |
| `surfaces` | record key to surface | Named painted backgrounds. `app` is required |
| `controls` | object | Named styles for buttons, sliders, knobs, switches, displays |
| `layout` | object | Grid variants and decorative layers |
| `components` | object | Which style each player part uses |
| `visualization` | object | Spectrum and waveform presentation |
| `window` | object | Frameless window decoration and size limits |

## Assets

```json
"assets": { "vault": { "path": "assets/backgrounds/vault.svg", "type": "svg" } }
```

- `path`: lower-case, forward slashes, under `assets/`, at most 3 sub-directories, each segment `[a-z0-9][a-z0-9_-]{0,47}`, extension `svg`, `png`, `webp` or `woff2`. Absolute paths, drive letters, UNC, backslashes, `..`, percent-encoding and Windows device names (`con`, `nul`, `com1` ...) are rejected.
- `type` must match the extension (`ASSET_TYPE_MISMATCH`). Two keys cannot share a path (`ASSET_PATH_DUPLICATE`).
- A `woff2` asset must be used by a `tokens.font.*.fontAsset`, and a font asset must be `woff2` (`ASSET_KIND`).
- Every asset key used anywhere must be declared (`ASSET_MISSING_REF`).
- The scanner checks file existence, symlinks, real-path containment, magic bytes, size and, for SVG, the safety allowlist (ADR 0010).

Limits (`SKIN_LIMITS`):

| Limit | Value |
|---|---|
| Manifest size | 128 KiB |
| Assets per skin | 96 |
| Total asset bytes | 24 MiB |
| SVG file | 256 KiB, at most 5000 elements, depth 32, 40 filter primitives |
| Raster file (png, webp) | 3 MiB, at most 4096 px per side |
| Decoded pixels (png, webp) | sum of width x height at most 64 Mpx (256 MiB RGBA); over budget gives `TOTAL_TOO_LARGE` |
| Font file (woff2) | 256 KiB |
| Preview image | at most 640 px per side |
| Surfaces | 16, each with at most 6 layers |
| Styles | 8 buttons, 8 sliders, 4 knobs, 4 switches, 4 displays |
| Layout | 4 variants, 12 tracks per axis, 24 decor layers |
| Skins scanned / registered | 32 / 8 |

Skin assets reach the renderer only as `media://skin/<uuid>` URLs minted by the main process.

## `tokens`

| Group | Fields |
|---|---|
| `color` | `appBg`, `surface`, `surfaceRaised`, `surfaceInset`, `borderSubtle`, `borderControl`, `text`, `textMuted`, `textDisabled`, `accent`, `onAccent`, `focus`, `danger`, `warning`, `glow`, `displayBg`, `displayText`, `rowAlt`, `rowSelected`, `onRowSelected` (all required hex) |
| `space` | `s1` 0 to 8, `s2` 0 to 16, `s3` 0 to 24, `s4` 0 to 32, `s5` 0 to 40, `s6` 0 to 64 (px) |
| `shape` | `radius1` 0 to 24, `radius2` 0 to 32, `borderWidth` 0 to 6, `focusRingWidth` 2 to 4, `focusRingOffset` 0 to 6, `controlSize` 28 to 56 |
| `font` | `size1` 9 to 16, `size2` 10 to 20, `size3` 11 to 28, `size4` 14 to 40, `ui`, `mono`, `display` (font stacks), `displayTransform` (`none`, `uppercase`, `small-caps`), `displayTracking` 0 to 0.4, optional `displayWeight` 400 to 900 (default 600) |
| `motion` | `durationFast` 0 to 400 ms, `durationSlow` 0 to 1200 ms |

A font stack is `{ families: string[] (max 6, names match [A-Za-z0-9][A-Za-z0-9 -]{0,39}), generic: serif | sans-serif | monospace | system-ui, fontAsset?: key }`. Only locally installed families or the declared `woff2` asset are used.

Tokens become CSS custom properties with the `--na-` prefix (`src/shared/skins/css-vars.ts`), for example `--na-color-text`, `--na-space-1`, `--na-focus-ring-width`, `--na-font-family-display`, `--na-duration-fast`. The renderer sets them from the validated object. A skin never writes CSS.

### Contrast floors

Validation computes WCAG contrast for these pairs and emits `CONTRAST` with the path of the foreground token when one fails. Text pairs need 4.5:1 and focus pairs 3:1. A skin with any failure is not registered as `ok` and cannot be activated.

| Foreground | Backgrounds | Floor |
|---|---|---|
| `text` | `appBg`, `surface`, `surfaceRaised`, `surfaceInset`, `rowAlt` | 4.5 |
| `textMuted` | `surface` | 4.5 |
| `onRowSelected` | `rowSelected` | 4.5 |
| `displayText` | `displayBg` | 4.5 |
| `onAccent` | `accent` | 4.5 |
| `focus` | `appBg`, `surface` | 3 |

Colors with an alpha channel fail the contrast parse (it accepts `#rrggbb` only), so use opaque colors in these tokens.

### Optional v2 additions (schemaVersion stays 1)

- `tokens.icon` (optional): `glowRadius` 0 to 12, `glowColor` hex, `opacity` 0.4 to 1. Applies to built-in glyphs and skin icon art.
- `controls.sliders.*.thumb`: optional `glow` 0 to 1, `glowColor` hex, `pressScale` 0.8 to 1.2 (applied while the slider is pressed).
- Existing manifests without these fields load unchanged.

## `surfaces`

A record of named backgrounds. `app` must exist (`SURFACE_APP_MISSING`).

```json
"panel": {
  "color": "#18251E",
  "layers": [{ "asset": "stone", "size": "tile", "tile": { "width": 128, "height": 128 },
               "position": "top-left", "opacity": 1, "blend": "normal" }],
  "frame": { "asset": "frame-carved", "slice": { "top": 8, "right": 8, "bottom": 8, "left": 8 },
             "width": { "top": 6, "right": 6, "bottom": 6, "left": 6 }, "fill": false },
  "radius": 4,
  "shadow": "inset"
}
```

- `layers[].size`: `cover`, `contain`, `tile` (needs `tile`, 8 to 1024 px), `auto`. `position`: nine anchors. `blend`: `normal`, `multiply`, `screen`, `overlay`, `soft-light`, `lighten`, `color-dodge`.
- `frame` is a nine-slice border image: `asset`, `slice` (image px, 1 to 256), `width` (CSS px per side, 0 to 96), `fill`. Optional `repeat` (`stretch` default, `round`, `repeat`, `space`; emitted as `border-image-repeat`, use `round` or `repeat` so ribs, stitches and cables are not stretched) and `outset` (`{top,right,bottom,left}`, integers 0 to 32 CSS px, all four required; default 0). `slice` is in image pixels and `width` in CSS pixels, so 2x art uses a 2x slice. `shadow`: `none`, `inset`, `raised`, `glow`, `deep` (heavy inner shadow), `halo` (tight plus wide glow). Optional `glowColor` (hex) tints `glow` and `halo`; default is `tokens.color.glow`.

## `controls`

Named styles, referenced from `components` and `window`.

| Group | Fields |
|---|---|
| `buttons` | `shape` (`circle`, `diamond`, `rect`, `rounded-rect`, `hexagon`, `arch`, `free` = no clipping, the transparent art is the shape; the full rectangle stays the hit area), `width`/`height` 20 to 96, `face`, `iconScale` 0.3 to 0.9, optional `playingFace` (asset key, shown while play/pause is in the playing state), `faceFit` (`stretch`, `contain`), `border` (default true; false removes the built-in bezel), `iconOffset` (`{x,y}`, integers -16 to 16 px), `states` (`normal` required; `hover`, `pressed`, `disabled`, `checked` optional) each with `face`, `brightness` 0.4 to 1.8, `offsetY` -3 to 3, `glow` 0 to 1 |
| `sliders` | `orientation`, `thickness` 4 to 48, `trackAsset`, optional `trackFrame` (nine-slice object as `surfaces.*.frame`, replaces `trackAsset`), `trackBorder` (default true), `fillAsset` (raster fill used with `fill: solid`; not rescaled, clipped to the value), `fill` (`none`, `solid`, `segmented`), `fillColor` (color ref), `segments` 4 to 40, `thumb` (`shape`, `width`, `height` 8 to 64, `asset`, `fit` `stretch`/`contain`, `border` default true), `ticks` |
| `knobs` | `size` 32 to 140, `capAsset` (required), `indicator` (`none`, `line`, `dot`), `indicatorColor`, `sweepStart` -180 to 0, `sweepEnd` 0 to 180, `ticks` |
| `switches` | `kind` (`lever`, `latch`, `led-button`, `rocker`), `width`, `height`, `onAsset`, `offAsset`, `ledColor`, `label` (`above`, `below`, `inline`) |
| `displays` | `kind` (`text`, `seven-segment`), `font` (`ui`, `mono`, `display`), `fontSize` 10 to 32, `color`, `background` (surface key), `glowRadius` 0 to 12, `letterSpacing` 0 to 0.3, `uppercase`, `scanlines` |

Color references (`fillColor`, `indicatorColor`, `ledColor`, display `color`) are one of `accent`, `glow`, `text`, `textMuted`, `displayText`, `warning`, `danger`. They resolve to token colors, so they follow the contrast-checked palette.

`playingFace`, `trackFrame.asset` and `fillAsset` must name declared assets. The range input always covers the whole slider box in both orientations, so art never shrinks the hit area. Buttons draw their own `:focus-visible` outline on the rectangular box. Slider thumb transitions are off under `prefers-reduced-motion`.

There is no focus state in the schema. Keyboard focus is drawn by the trusted components from `tokens.color.focus` and `tokens.shape.focusRing*`.

## `layout`

```json
"layout": {
  "variants": [
    { "minWidth": 0, "columns": [{"kind":"px","value":288},{"kind":"minmax","min":224,"maxFr":1}],
      "rows": [{"kind":"px","value":96},{"kind":"fr","value":1}],
      "areas": [["artwork","track-info"],["playlist","equalizer"]], "gap": 8, "padding": 12 }
  ],
  "decor": [ ... ]
}
```

- Track kinds: `fr` (0.1 to 12), `px` (0 to 1600), `minmax` (`min` px and `maxFr`), `auto`.
- Region ids for `areas`: `track-info`, `artwork`, `transport`, `seek`, `volume`, `visualization`, `equalizer`, `playlist`, `status`, `github`. `.` is an empty cell.
- The mandatory regions `transport`, `seek`, `track-info`, `volume`, `playlist` must appear in every variant (`LAYOUT_MANDATORY_MISSING`).
- Exactly one variant has `minWidth: 0` (`LAYOUT_NO_BASE_VARIANT`) and no two share a `minWidth`. The `areas` matrix must match the track counts (`LAYOUT_AREAS_SHAPE`). Every placed region needs an entry in `components.regions` (`REGION_FRAME_MISSING`).
- The renderer picks the widest variant whose `minWidth` is at most the content width.
- `decor` entries place an asset on `app` or a region: `anchor`, `offsetX`/`offsetY` (-400 to 400), `width`/`height` (px), optional `sizing` (`widthPercent` and `heightPercent`, integers 1 to 200, percent of the target region; `fit` `stretch`, `contain` or `cover`, where `contain` and `cover` keep the aspect ratio and centre the image), `opacity`, `blend`, `layer` (`behind`, `above`), `motion` (`none`, `drift`, `pulse`, `flicker`, `sweep` slow horizontal travel, `breathe` opacity and scale). Motion is disabled by `prefers-reduced-motion`. Decor layers are `aria-hidden`, not focusable and `pointer-events: none`, so they never intercept the mouse.

**Not enforced.** Region rectangles (`LAYOUT_AREA_NOT_RECT`) and fit at `window.minSize` (`LAYOUT_DOES_NOT_FIT`) are in the issue code list but the current validator does not emit them (finding SK-01, accepted for the built-in root, see `docs/engineering/backlog.md`). The bundled skins are checked by hand and by the Playwright layout audit. Check every variant yourself, as described in the authoring guide.

## `components`

Chooses the variants and styles used by each trusted component.

| Key | Fields |
|---|---|
| `regions` | partial record region id to `{ surface, inset 0 to 48, heading: visible or visually-hidden }` |
| `transport` | `arrangement` (`row`, `cluster`), `button`, `playButton`, `toggleButton` (button style keys), `gap` |
| `seek` | `control` (slider key, must be horizontal), `time` (display key), `timePlacement` (`inline-end`, `above`, `split`) |
| `volume` | `control` (`{ kind: slider or knob, style }`), `muteButton` (button key or null) |
| `trackInfo` | `variant` (`stacked`, `marquee-line`, `lcd-two-line`, `plaque`), `display`, `showAlbum` |
| `artwork` | `variant` (`plain`, `framed`, `bezel`, `arched`, `round`), `frame` (surface key), `placeholder` (asset key) |
| `equalizer` | `arrangement` (`bands-then-preamp`, `preamp-first`), `band` (control ref, a slider must be vertical), `preamp`, `bypass` (switch key), `presets` (`select`, `cycle-button`), `presetButton`, `showGainScale`, `showFrequencyLabels`, `showValues` |
| `playlist` | `rowVariant` (`compact`, `two-line`), `rowHeight` 18 to 40, `columns` (`index`, `duration`, `thumbnail`), `header`, `toolbarButton`, `scrollbarWidth` 6 to 16 |
| `status` | `display` |

Every style key must exist in the matching `controls` or `surfaces` map (`STYLE_MISSING_REF`).

## `visualization`

| Field | Values |
|---|---|
| `defaultMode` | `spectrum`, `waveform` |
| `allowToggle` | boolean |
| `spectrum` | `style` (`bars`, `segments`, `line`, `dots`, `needles`), `bars` 16 to 64, `barGap` 0 to 8, `segmentHeight` 2 to 12, `peakHold`, `mirror`, `stops` (2 to 5 gradient stops `{ at 0 to 1, color }`) |
| `waveform` | `style` (`line`, `filled`, `dots`), `lineWidth` 1 to 4, `color`, `glowRadius` 0 to 12 |
| `needles` | optional, required when `spectrum.style` is `needles`: `dial` (asset key), `needleColor`, `sweepStart` -90 to 0, `sweepEnd` 0 to 90, `lengthRatio` 0.3 to 1 |
| `surface` | surface key behind the canvas |
| `grid`, `scanlines` | booleans |
| `frameRate` | `30` or `60` |

Stop and waveform colors are a hex color or a color reference. The analyser settings and the audio graph are not part of a skin.

## `window`

| Field | Values |
|---|---|
| `decoration` | `custom` (only value) |
| `minSize` | width 560 to 1000, height 360 to 700. Applied as the window minimum size |
| `preferredSize` | width 560 to 1920, height 360 to 1200. Used for the initial size only |
| `titleBar` | `height` 24 to 56, `surface`, `align` (`start`, `center`), `controlsSide` (`start`, `end`), `buttonStyle` (button key), `menu` (`inline`, `collapsed`), `titleVisible` |
| `frame` | optional surface key |
| `resizeGrip` | boolean |

The title bar and its minimize, maximize and close buttons are drawn by a trusted component. The skin only styles them. Window actions cross a fixed bridge with no arguments (ADR 0009).

## Icons

`icons` maps these ids to asset keys: `play`, `pause`, `stop`, `previous`, `next`, `shuffle`, `repeat`, `repeat-one`, `volume`, `mute`, `open`, `clear`, `minimize`, `maximize`, `restore`, `close`. Every icon is optional. The bundled skins map the transport, shuffle, repeat, volume and window icons they use.

## Validation outcome

The scanner returns one record per skin: `ok`, `invalid` or `incompatible`, with at most 8 issue codes. Codes (`SKIN_ISSUE_CODES`): schema and version (`SCHEMA`, `SCHEMA_VERSION`, `JSON_PARSE`, `ID_MISMATCH`, `RESERVED_ID`), references and limits (`ASSET_*`, `STYLE_*`, `SURFACE_APP_MISSING`, `REGION_FRAME_MISSING`, `KNOB_SWEEP`, `NEEDLES_MISSING`, `EQ_BAND_NOT_VERTICAL`, `SEEK_NOT_HORIZONTAL`), layout (`LAYOUT_*`), `CONTRAST`, and file checks (`MANIFEST_TOO_LARGE`, `FILE_MISSING`, `FILE_TOO_LARGE`, `FILE_SYMLINK`, `FILE_ESCAPE`, `MAGIC_MISMATCH`, `IMAGE_TOO_LARGE`, `IMAGE_UNPARSEABLE`, `SVG_UNSAFE`, `TOTAL_TOO_LARGE`). Codes carry a JSON path, never a file path or exception text.

## Bundled skins (skins v2)

Four skins ship: Morgul Revenant 2.0, Analog 1984, Biomechanical Nightmare and Necrotic Laboratory. All are pure data: one manifest plus SVG assets, no engine change. They use the existing v2 additions (shadows `halo` and `deep`, thumb glow and press scale, `tokens.icon`, `displayWeight`, decor `sweep` and `breathe`), nine-slice frames, translucent surfaces and the strict asset limits. Known engine limits that the skins work around: no per-panel clip-path silhouettes, no navigation region, shell UI (title badge, status chip) is not skinnable, and nine-slice frame edges stretch. Asset licenses: `docs/assets.md`.

## Raster artwork pack (24 MiB, 3 MiB per file)

The limits above allow full raster skins. Contract for the Biomechanical Nightmare pack: `docs/design/biomechanical-artwork-contract.md`. Perf notes (decoded memory, switch timing still to measure in a GUI): `.agents/tasks/raster-engine/perf-notes.md`. Existing schemaVersion 1 manifests stay valid; every new field is optional.

