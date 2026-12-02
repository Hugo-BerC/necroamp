# Necrotic Laboratory: asset license record

All files under `assets/` and `skin.json` are original works created for NecroAmp and released under MIT, the same as the repository.

- **Raster art (WebP):** derived deterministically by `scripts/skins/build-necrotic-laboratory.mjs` (sharp) from material-only regions of the AI-generated mockup `docs/design/references/zombieskin.png`, supplied by the repository owner (see the owner's message that the reference images were AI generated and moved to `docs/design/references`). Only steel, rust, fog and fluid regions are used. No region with UI text, icons, figures, corpses or faces is used.
- **Icons (SVG):** hand-written original SVG.
- **Third-party material:** none. No Winamp or other player skin assets.
- **Fonts:** none bundled. `skin.json` names system font stacks only.
- **Generator provenance:** the mockup's generator and prompt are not recorded in the repository. The owner should confirm its terms (open decision 14) before release.

## Reference regions used (pixel boxes, left top width height, 1448x1086)

| Region | Box | Used for |
| --- | --- | --- |
| rust | 728 994 56 34 | rust, blood and face textures, control faces, thumbs |
| plate | 740 998 40 26 | flesh texture, toggle faces, art placeholder |
| fluid | 632 1004 36 26 | slime texture, hot play face |
| fog | 880 1054 240 32 | app background, grime, visualizer background, grooves, switches |
| stripA | 300 398 560 22 | rust, plate and inset frames, title bar tile |
| stripB | 930 398 430 22 | stained, tank and window frames |
| hose | 0 1030 420 56 | pipe decor (left and mirrored right) |
| bench | 600 985 260 55 | machinery decor |

## Files

| Path | Author | Source | License |
| --- | --- | --- | --- |
| `assets/preview.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/backgrounds/art-placeholder.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/backgrounds/fog-bg.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/backgrounds/titlebar-shade.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/backgrounds/titlebar-tile.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/backgrounds/vis-bg.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/controls/face-bulb-hot.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/controls/face-bulb.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/controls/face-plate-close.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/controls/face-plate.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/controls/face-round-lit.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/controls/face-round.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/controls/face-toggle-on.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/controls/face-toggle.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/controls/groove-h.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/controls/groove-v.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/controls/switch-off.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/controls/switch-on.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/controls/thumb-bar.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/controls/thumb-block.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/controls/thumb-diamond.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/decor/glow-pool.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/decor/machinery.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/decor/pipe-run-flip.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/decor/pipe-run.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/frames/frame-flesh.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/frames/frame-inset.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/frames/frame-plate.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/frames/frame-rust.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/frames/frame-tank.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/frames/frame-window.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/icons/clear.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/icons/close.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/icons/maximize.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/icons/minimize.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/icons/mute.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/icons/next.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/icons/open.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/icons/pause.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/icons/play.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/icons/previous.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/icons/repeat-one.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/icons/repeat.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/icons/restore.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/icons/shuffle.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/icons/stop.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/icons/volume.svg` | NecroAmp contributors | Hand-written SVG | MIT |
| `assets/textures/blood-tile.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/textures/flesh-tile.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/textures/grime-tile.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/textures/rust-tile.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
| `assets/textures/slime-tile.webp` | NecroAmp contributors | Derived from reference regions by `scripts/skins/build-necrotic-laboratory.mjs` | MIT |
