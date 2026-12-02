# Biomechanical Nightmare: asset license record

All files under `assets/` and `skin.json` are original works created for NecroAmp. This is the 2.0 redesign ("The Resonator"). Raster art is now derived from the owner-supplied reference mockup.

- **Author:** Derived artwork. Source image `docs/design/references/alienskin.png` is an AI-generated mockup supplied by the repository owner (who stated it was AI-generated and placed it in `docs/design/references/`). Derivatives built by NecroAmp contributors with a deterministic script.
- **Source:** `scripts/skins/build-biomechanical-nightmare.mjs` crops, masks, grades and composites scenery, material and ornament regions of the reference (no text or icon regions) into every WebP under `assets/` using `sharp` (Apache-2.0, devDependency only). Icons under `assets/icons/` remain hand-written SVG.
- **License:** MIT, the same license as the repository.
- **Third-party material:** none. No photographs, scans, stock textures, fonts, sounds, film or game imagery, franchise names or logos. Giger, Alien and other franchise designs are conceptual references only; no shape was traced or copied.
- **Not shipped:** the contract slot `decor-alien-architecture` is reserved for externally produced artwork and is absent from this skin. See `docs/design/biomech-redesign-external-assets.md`. When it arrives, its author and licence must be recorded here before it is added. `decor-exoskeleton` (spine, ribs and conduit) is now generated in code and shipped.
- **Provenance and decision 14:** produced by an AI agent under the owner's autonomy mandate. Open decision 14 in `structure.md` has no separate recorded human decision on artwork production. The owner should confirm it.
- **Fonts:** none bundled. System font stacks are referenced by name only.

## Files

Every file has the author, source and license above. Per-file list with sizes: `docs/assets.md`, section "Biomechanical Nightmare".

| Group                 | Files                                                                                                                                                                            |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `assets/backgrounds/` | bg-app (brushed titanium slab), bg-visualizer, bg-titlebar, bg-artwork-placeholder (WebP)                                                                                        |
| `assets/frames/`      | frame-window, frame-visualizer, frame-readout, frame-equalizer, frame-playlist, frame-transport, frame-artwork (WebP, nine-slice)                                                |
| `assets/controls/`    | key-play-\* (5), transport-\* (4), toggle-\* (5), win-\* (3), switch-on and switch-off, thumb-eq-fader, thumb-preamp, thumb-volume, thumb-seek, track-\* (3), fill-\* (3) (WebP) |
| `assets/decor/`       | decor-core (energy cell), decor-exoskeleton (spine, ribs, conduit), decor-vis-grid, decor-vis-lamps, overlay-luminous-bloom (WebP)                                               |
| `assets/icons/`       | 16 glyph SVGs                                                                                                                                                                    |
| `assets/preview.webp` | skin picker preview                                                                                                                                                              |

Removed in 2.0: the skull and insectoid ornaments, the eye-socket play key, the membrane overlay, the tube and tendon decor, the tiled `mat-*` textures and the streak overlay.

## Raster provenance

Art-review fix pass: the human silhouette at the end of the reference corridor (box 709,862,52x84) is painted out in memory before any crop, by stretching the clean corridor light beside it (762,862,26x84) over it with a feathered mask. No derived asset contains the figure. `panel-relief` is a low-contrast tile from the ribbed hose region (4,10,70x70) used inside panels.

Every raster below derives from `docs/design/references/alienskin.png`. Text for every raster: AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author).

| Path                                             | Source reference                       | Provenance                                                                                                                              |
| ------------------------------------------------ | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `assets/backgrounds/bg-app.webp`                 | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/backgrounds/bg-artwork-placeholder.webp` | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/backgrounds/bg-titlebar.webp`            | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/backgrounds/bg-visualizer.webp`          | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/textures/panel-relief.webp`              | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/fill-eq-vertical.webp`          | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/fill-seek.webp`                 | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/fill-volume.webp`               | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/key-play-disabled.webp`         | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/key-play-hover.webp`            | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/key-play-normal.webp`           | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/key-play-playing.webp`          | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/key-play-pressed.webp`          | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/switch-off.webp`                | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/switch-on.webp`                 | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/thumb-eq-fader.webp`            | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/thumb-preamp.webp`              | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/thumb-seek.webp`                | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/thumb-volume.webp`              | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/toggle-checked.webp`            | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/toggle-disabled.webp`           | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/toggle-hover.webp`              | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/toggle-normal.webp`             | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/toggle-pressed.webp`            | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/track-eq-vertical.webp`         | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/track-seek.webp`                | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/track-volume.webp`              | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/transport-disabled.webp`        | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/transport-hover.webp`           | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/transport-normal.webp`          | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/transport-pressed.webp`         | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/win-hover.webp`                 | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/win-normal.webp`                | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/controls/win-pressed.webp`               | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/decor/decor-core.webp`                   | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/decor/decor-exoskeleton.webp`            | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/decor/decor-vis-grid.webp`               | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/decor/decor-vis-lamps.webp`              | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/decor/overlay-luminous-bloom.webp`       | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/frames/frame-artwork.webp`               | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/frames/frame-equalizer.webp`             | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/frames/frame-playlist.webp`              | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/frames/frame-readout.webp`               | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/frames/frame-transport.webp`             | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/frames/frame-visualizer.webp`            | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/frames/frame-window.webp`                | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
| `assets/icons/clear.svg`                         | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/icons/close.svg`                         | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/icons/maximize.svg`                      | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/icons/minimize.svg`                      | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/icons/mute.svg`                          | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/icons/next.svg`                          | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/icons/open.svg`                          | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/icons/pause.svg`                         | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/icons/play.svg`                          | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/icons/previous.svg`                      | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/icons/repeat-one.svg`                    | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/icons/repeat.svg`                        | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/icons/restore.svg`                       | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/icons/shuffle.svg`                       | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/icons/stop.svg`                          | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/icons/volume.svg`                        | none (hand-written SVG)                | Original, MIT                                                                                                                           |
| `assets/preview.webp`                            | `docs/design/references/alienskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: NOT YET RECORDED (pending from author) |
