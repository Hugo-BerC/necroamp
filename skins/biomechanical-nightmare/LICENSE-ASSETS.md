# Biomechanical Nightmare: asset license record

All files under `assets/` and `skin.json` are original works created for NecroAmp. This is the 2.0 redesign ("The Resonator"). Nothing from the 1.0 artwork was reused.

- **Author:** NecroAmp contributors. Authored as procedural source code by an AI coding agent (Kiro skin-artist role) on behalf of the repository owner.
- **Source:** `art-src/biomechanical-nightmare/*.mjs` (`controls.mjs` keys, thumbs, rails and fills; `frames.mjs` nine-slice bezels; `scenes.mjs` backgrounds and decor; `icons.mjs` the 16 SVG icons; `lib.mjs` shared helpers). `scripts/build-biomech-art.mjs` renders them deterministically (fixed seeds, fixed encoder settings) to WebP at the pixel sizes of `docs/design/biomechanical-artwork-contract.json` using `sharp` 0.35.6 (Apache-2.0; devDependency only, never shipped). `assets/preview.webp` is a downscaled NecroAmp screenshot of this skin (`art-src/biomechanical-nightmare/preview-source.png`).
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
