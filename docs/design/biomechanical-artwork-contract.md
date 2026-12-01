# Biomechanical Nightmare: artwork contract

Contract for the external artwork producer. Machine-readable twin: `biomechanical-artwork-contract.json` (same ids and values; the JSON is authoritative if they differ). Manifest semantics: `docs/design/skin-manifest.md`.

Status: artwork is not produced here. `skins/biomechanical-nightmare` stays the current SVG skin, unchanged, until a pack matching this contract is integrated. No placeholder art is added.

## Rules for every file

- Destination: `skins/biomechanical-nightmare/assets/<path>` exactly as listed (lower-case, `[a-z0-9_-]` segments, forward slashes).
- Format: WebP (lossy for opaque textures and backgrounds, lossless or high-quality with alpha for frames, controls and decor). PNG with alpha is also accepted by the engine, but the paths below are `.webp`; keep the extension and the manifest `type` in step if you choose PNG.
- Pixel size is 2x. CSS display size is the pixel size divided by 2 unless the table says otherwise. Do not exceed 4096 px per side.
- Each file must be at most its max size (hard engine cap: 3 MiB per raster). The pack must stay within 24 MiB total and 96 asset keys per skin, including the 16 existing SVG icons that remain in use.
- Decoded pixel budget: all PNG and WebP assets together at most 64 Mpx (this pack is about 8.8 Mpx).
- Original artwork only, with provenance and licence recorded in `docs/assets.md`. No third-party skin assets, names or trademarks.
- Do not bake functional icons into control faces; play, pause, previous, next and the other glyphs remain the existing SVG icons.
- Window size: minimum 880x640, preferred 1180x760. Backgrounds must survive cropping by `cover` at 880x640, 1180x760 and 1600x1000.

## Scaling and edge requirements

- **Nine-slice frames and tracks:** `slice` is in image pixels, `width` in CSS px (slice / 2 for 2x art). Corners are unique art. Edge strips must tile seamlessly end to end so `repeat` and `round` never show a seam or cut a feature in half. Centre is transparent for frames (`fill: false`).
- **Tiles:** seamless on the stated axes (opposite edges match).
- **Fills:** same size as the track, drawn full, not scaled. The engine clips them to the current value.
- **Thumbs and faces:** the object is drawn inside the rectangle with transparent surroundings. The whole rectangle remains the hit area and focus ring, so irregular shapes are fine (`shape: free`).
- **Decor:** non-interactive; never place essential art where controls sit. Sized with `sizing.widthPercent` or `heightPercent` and `fit` where the table says so.
## Assets

### Backgrounds

| id | file | px | CSS | alpha | state | max KiB | req | manifest field |
|---|---|---|---|---|---|---|---|---|
| `bg-app` | `backgrounds/bg-app.webp` | 2400x1600 | 1200x800 | no | none | 1536 | req | `surfaces.app.layers[].asset (size cover)` |
| `bg-visualizer` | `backgrounds/bg-visualizer.webp` | 1200x400 | 600x200 | no | none | 640 | req | `surfaces.vis.layers[].asset (size cover)` |
| `bg-titlebar` | `backgrounds/bg-titlebar.webp` | 2400x76 | 1200x38 | no | none | 384 | req | `surfaces.titlebar.layers[].asset (size cover)` |
| `bg-titlebar-tile` | `backgrounds/bg-titlebar-tile.webp` | 256x76 | 128x38 | no | none | 96 | opt | `surfaces.titlebar.layers[].asset (size tile, tile 128x38)` |
| `bg-artwork-placeholder` | `backgrounds/bg-artwork-placeholder.webp` | 512x512 | 256x256 | no | none | 320 | req | `surfaces.artframe.layers[].asset (size cover)` |
| `preview` | `preview.webp` | 640x400 | 640x400 | no | none | 256 | opt | `preview (top-level key, asset key)` |

### Materials

| id | file | px | CSS | alpha | state | max KiB | req | manifest field |
|---|---|---|---|---|---|---|---|---|
| `mat-organic-bone` | `textures/mat-organic-bone.webp` | 512x512 | 256x256 | no | none | 640 | req | `surfaces.*.layers[].asset (size tile, tile 256x256), Organic metallic bone` |
| `mat-ribbed-machinery` | `textures/mat-ribbed-machinery.webp` | 512x512 | 256x256 | no | none | 640 | req | `surfaces.*.layers[].asset (size tile, tile 256x256), Ribbed machinery` |
| `mat-dark-membrane` | `textures/mat-dark-membrane.webp` | 512x512 | 256x256 | no | none | 512 | req | `surfaces.*.layers[].asset (size tile, tile 256x256), Dark biological membrane` |
| `mat-cable-tendon` | `textures/mat-cable-tendon.webp` | 512x128 | 256x64 | no | none | 192 | opt | `surfaces.*.layers[].asset (size tile, tile 256x64)` |

### Frames

| id | file | px | CSS | alpha | state | max KiB | req | manifest field |
|---|---|---|---|---|---|---|---|---|
| `frame-window` | `frames/frame-window.webp` | 256x256 | 256x256 | yes | none | 512 | req | `surfaces.window-frame.frame.asset` |
| `frame-playlist` | `frames/frame-playlist.webp` | 256x256 | 256x256 | yes | none | 384 | req | `surfaces.playlist.frame.asset` |
| `frame-equalizer` | `frames/frame-equalizer.webp` | 256x256 | 256x256 | yes | none | 384 | req | `surfaces of components.regions.equalizer.surface, frame.asset` |
| `frame-visualizer` | `frames/frame-visualizer.webp` | 256x256 | 256x256 | yes | none | 384 | req | `surfaces.vis.frame.asset` |
| `frame-artwork` | `frames/frame-artwork.webp` | 256x256 | 256x256 | yes | none | 384 | req | `surfaces.artframe.frame.asset` |
| `frame-transport` | `frames/frame-transport.webp` | 256x256 | 256x256 | yes | none | 320 | req | `surface of components.regions.transport.surface, frame.asset` |

### Controls

| id | file | px | CSS | alpha | state | max KiB | req | manifest field |
|---|---|---|---|---|---|---|---|---|
| `play-core-normal` | `controls/play-core-normal.webp` | 112x112 | 56x56 | yes | normal (play) | 160 | req | `controls.buttons.eye-play.face / states.normal` |
| `play-core-hover` | `controls/play-core-hover.webp` | 112x112 | 56x56 | yes | hover | 160 | req | `controls.buttons.eye-play.states.hover.face` |
| `play-core-pressed` | `controls/play-core-pressed.webp` | 112x112 | 56x56 | yes | pressed | 160 | req | `controls.buttons.eye-play.states.pressed.face` |
| `play-core-playing` | `controls/play-core-playing.webp` | 112x112 | 56x56 | yes | playing (pause state) | 160 | req | `controls.buttons.eye-play.playingFace` |
| `play-core-disabled` | `controls/play-core-disabled.webp` | 112x112 | 56x56 | yes | disabled | 160 | opt | `controls.buttons.eye-play.states.disabled.face` |
| `transport-normal` | `controls/transport-normal.webp` | 64x64 | 32x32 | yes | normal | 64 | req | `controls.buttons.socket.face` |
| `transport-hover` | `controls/transport-hover.webp` | 64x64 | 32x32 | yes | hover | 64 | req | `controls.buttons.socket.states.hover.face` |
| `transport-pressed` | `controls/transport-pressed.webp` | 64x64 | 32x32 | yes | pressed | 64 | req | `controls.buttons.socket.states.pressed.face` |
| `transport-disabled` | `controls/transport-disabled.webp` | 64x64 | 32x32 | yes | disabled | 64 | opt | `controls.buttons.socket.states.disabled.face` |
| `toggle-normal` | `controls/toggle-normal.webp` | 64x64 | 32x32 | yes | normal | 64 | req | `controls.buttons.toggle.face` |
| `toggle-hover` | `controls/toggle-hover.webp` | 64x64 | 32x32 | yes | hover | 64 | req | `controls.buttons.toggle.states.hover.face` |
| `toggle-pressed` | `controls/toggle-pressed.webp` | 64x64 | 32x32 | yes | pressed | 64 | req | `controls.buttons.toggle.states.pressed.face` |
| `toggle-checked` | `controls/toggle-checked.webp` | 64x64 | 32x32 | yes | checked | 64 | req | `controls.buttons.toggle.states.checked.face` |
| `toggle-disabled` | `controls/toggle-disabled.webp` | 64x64 | 32x32 | yes | disabled | 64 | opt | `controls.buttons.toggle.states.disabled.face` |
| `switch-off` | `controls/switch-off.webp` | 96x48 | 48x24 | yes | off | 48 | req | `controls.switches.bypass.offAsset` |
| `switch-on` | `controls/switch-on.webp` | 96x48 | 48x24 | yes | on | 48 | req | `controls.switches.bypass.onAsset` |
| `thumb-eq-fader` | `controls/thumb-eq-fader.webp` | 48x48 | 24x24 | yes | normal (pressed state uses pressScale) | 48 | req | `controls.sliders.eq-band.thumb.asset` |
| `thumb-preamp-vertebra` | `controls/thumb-preamp-vertebra.webp` | 68x32 | 34x16 | yes | normal | 48 | req | `controls.sliders.eq-preamp.thumb.asset` |
| `thumb-volume` | `controls/thumb-volume.webp` | 48x48 | 24x24 | yes | normal | 48 | req | `controls.sliders.volume.thumb.asset` |
| `thumb-seek` | `controls/thumb-seek.webp` | 48x48 | 24x24 | yes | normal | 48 | opt | `controls.sliders.seek.thumb.asset` |
| `track-eq-vertical` | `controls/track-eq-vertical.webp` | 24x600 | 12x300 | yes | normal | 128 | req | `controls.sliders.eq-band.trackFrame (also eq-preamp)` |
| `track-seek` | `controls/track-seek.webp` | 800x28 | 400x14 | yes | normal | 160 | req | `controls.sliders.seek.trackFrame` |
| `track-volume` | `controls/track-volume.webp` | 800x28 | 400x14 | yes | normal | 160 | req | `controls.sliders.volume.trackFrame` |
| `fill-eq-vertical` | `controls/fill-eq-vertical.webp` | 24x600 | 12x300 | yes | fill (solid) | 128 | req | `controls.sliders.eq-band.fillAsset` |
| `fill-seek` | `controls/fill-seek.webp` | 800x28 | 400x14 | yes | fill (solid) | 160 | req | `controls.sliders.seek.fillAsset` |
| `fill-volume` | `controls/fill-volume.webp` | 800x28 | 400x14 | yes | fill (solid) | 160 | req | `controls.sliders.volume.fillAsset` |

### Decorations

| id | file | px | CSS | alpha | state | max KiB | req | manifest field |
|---|---|---|---|---|---|---|---|---|
| `decor-skeletal-top` | `decor/decor-skeletal-top.webp` | 472x108 | 236x54 | yes | none (non-interactive) | 256 | req | `layout.decor[].asset` |
| `decor-skeletal-bottom` | `decor/decor-skeletal-bottom.webp` | 352x52 | 176x26 | yes | none (non-interactive) | 192 | req | `layout.decor[].asset` |
| `decor-organic-tubes` | `decor/decor-organic-tubes.webp` | 800x200 | 400x100 | yes | none (non-interactive) | 384 | opt | `layout.decor[].asset` |
| `decor-mechanical-tendons` | `decor/decor-mechanical-tendons.webp` | 640x160 | 320x80 | yes | none (non-interactive) | 320 | opt | `layout.decor[].asset` |
| `decor-exoskeleton` | `decor/decor-exoskeleton.webp` | 640x240 | 320x120 | yes | none (non-interactive) | 384 | opt | `layout.decor[].asset` |
| `decor-alien-architecture` | `decor/decor-alien-architecture.webp` | 1200x300 | 600x150 | yes | none (non-interactive) | 512 | opt | `layout.decor[].asset` |
| `overlay-luminous-bloom` | `decor/overlay-luminous-bloom.webp` | 2000x400 | 1000x200 | yes | none (non-interactive) | 384 | opt | `layout.decor[].asset` |
| `overlay-luminous-streak` | `decor/overlay-luminous-streak.webp` | 2000x200 | 1000x100 | yes | none (non-interactive) | 256 | opt | `layout.decor[].asset` |
| `overlay-artwork-membrane` | `decor/overlay-artwork-membrane.webp` | 512x512 | 256x256 | yes | none (non-interactive) | 256 | opt | `layout.decor[].asset` |

## Nine-slice values

| id | slice t/r/b/l (image px) | width t/r/b/l (CSS px) | repeat |
|---|---|---|---|
| `frame-window` | 48/48/48/48 | 24/24/24/24 | round |
| `frame-playlist` | 40/40/40/40 | 20/20/20/20 | round |
| `frame-equalizer` | 40/40/40/40 | 20/20/20/20 | round |
| `frame-visualizer` | 40/40/40/40 | 20/20/20/20 | round |
| `frame-artwork` | 48/48/48/48 | 24/24/24/24 | round |
| `frame-transport` | 32/32/32/32 | 16/16/16/16 | repeat |
| `track-eq-vertical` | 24/8/24/8 | 12/4/12/4 | round |
| `track-seek` | 8/28/8/28 | 4/14/4/14 | round |
| `track-volume` | 8/28/8/28 | 4/14/4/14 | round |

`outset` is 0 for all frames unless the producer draws glow beyond the border; then state it (0 to 32 CSS px).

## Byte budget

| Group | Assets | Required | Optional | Max bytes (sum) |
|---|---|---|---|---|
| backgrounds | 6 | 4 | 2 | 3.16 MiB |
| materials | 4 | 3 | 1 | 1.94 MiB |
| frames | 6 | 6 | 0 | 2.31 MiB |
| controls | 26 | 22 | 4 | 2.50 MiB |
| decorations | 9 | 2 | 7 | 2.88 MiB |
| **Total** | 51 | 37 | 14 | **12.78 MiB** of 24 MiB |

Sum of per-file maximums is 12.78 MiB, below the 24 MiB total cap. Required assets only: see the JSON `budget` block. Counts: 37 required, 14 optional, 51 in total.

