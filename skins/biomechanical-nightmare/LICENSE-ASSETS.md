# Biomechanical Nightmare: asset license record

All files under `assets/` and `skin.json` are original works created for NecroAmp.

- **Author:** NecroAmp contributors. Authored as procedural SVG source code by an AI coding agent (Kiro skin-artist role) on behalf of the repository owner.
- **Source:** `art-src/biomechanical-nightmare/*.mjs` (gradients, lighting filters, seeded procedural noise and vector shapes). `scripts/build-biomech-art.mjs` renders them deterministically to WebP at the pixel sizes of `docs/design/biomechanical-artwork-contract.json` using `sharp` 0.35.6 (Apache-2.0; devDependency only, never shipped). `assets/preview.webp` is derived from a NecroAmp screenshot of this skin (`art-src/biomechanical-nightmare/preview-source.png`).
- **License:** MIT, the same license as the repository.
- **Third-party material:** none. No photographs, scans, stock textures, fonts, sounds, film or game imagery, franchise names or logos. The insectoid ornaments, vertebra frames, eye sockets and tunnel are invented shapes. The 16 SVG icons under `assets/icons/` are unchanged from the previous revision.
- **Provenance and decision 14:** produced by an AI agent under the owner's autonomy mandate. Open decision 14 in `structure.md` has no separate recorded human decision on artwork production. The owner should confirm it.
- **Fonts:** none bundled. System font stacks are referenced by name only.

## Files

Every file has the author, source and license above. Per-file list with sizes: `docs/assets.md`, section "Biomechanical Nightmare".

| Group                 | Files                                                                                                                                                                                         |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `assets/backgrounds/` | bg-app, bg-visualizer, bg-titlebar, bg-artwork-placeholder (WebP)                                                                                                                             |
| `assets/textures/`    | mat-organic-bone, mat-ribbed-machinery, mat-dark-membrane (WebP)                                                                                                                              |
| `assets/frames/`      | frame-window, frame-playlist, frame-equalizer, frame-visualizer, frame-artwork, frame-transport (WebP)                                                                                        |
| `assets/controls/`    | play-core-_, transport-_, toggle-_, switch-_, thumb-_, track-_, fill-* (WebP)                                                                                                                 |
| `assets/decor/`       | decor-skeletal-top, decor-skeletal-bottom, decor-organic-tubes, decor-mechanical-tendons, decor-exoskeleton, overlay-luminous-bloom, overlay-luminous-streak, overlay-artwork-membrane (WebP) |
| `assets/icons/`       | 16 glyph SVGs                                                                                                                                                                                 |
| `assets/preview.webp` | skin picker preview                                                                                                                                                                           |
