# Necrotic Laboratory: asset license record

All files under `assets/` and `skin.json` are original works created for NecroAmp and released under MIT, the same as the repository.

- **Raster art (WebP):** derived deterministically by `scripts/skins/build-necrotic-laboratory.mjs` (sharp) from material-only regions of the AI-generated mockup `docs/design/references/zombieskin.png`, supplied by the repository owner (see the owner's message that the reference images were AI generated and moved to `docs/design/references`). Only steel, rust, fog and fluid regions are used. No region with UI text, icons, figures, corpses or faces is used.
- **Icons (SVG):** hand-written original SVG.
- **Third-party material:** none. No Winamp or other player skin assets.
- **Fonts:** none bundled. `skin.json` names system font stacks only.
- **Generator provenance:** the mockup's generator and prompt are not recorded in the repository. The owner should confirm its terms (open decision 14) before release.

## Reference regions used (pixel boxes, left top width height, 1448x1086)

| Region | Box             | Used for                                                        |
| ------ | --------------- | --------------------------------------------------------------- |
| rust   | 728 994 56 34   | rust, blood and face textures, control faces, thumbs            |
| plate  | 740 998 40 26   | flesh texture, toggle faces, art placeholder                    |
| fluid  | 632 1004 36 26  | slime texture, hot play face                                    |
| fog    | 880 1054 240 32 | app background, grime, visualizer background, grooves, switches |
| stripA | 300 398 560 22  | rust, plate and inset frames, title bar tile                    |
| stripB | 930 398 430 22  | stained, tank and window frames                                 |
| hose   | 0 1030 420 56   | pipe decor (left and mirrored right)                            |
| bench  | 600 985 260 55  | machinery decor                                                 |

## Raster provenance

Art-review fix pass: lime accents (#B7FF1A) in the generated controls, frames and glow were dimmed to a desaturated olive (#8A9B3C).

Every raster below derives from `docs/design/references/zombieskin.png`. Text for every raster: AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation).

| Path                                      | Source reference                        | Provenance                                                                                                                         |
| ----------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `assets/backgrounds/art-placeholder.webp` | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/backgrounds/fog-bg.webp`          | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/backgrounds/titlebar-shade.webp`  | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/backgrounds/titlebar-tile.webp`   | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/backgrounds/vis-bg.webp`          | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/face-bulb-hot.webp`      | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/face-bulb.webp`          | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/face-plate-close.webp`   | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/face-plate.webp`         | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/face-round-lit.webp`     | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/face-round.webp`         | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/face-toggle-on.webp`     | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/face-toggle.webp`        | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/groove-h.webp`           | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/groove-v.webp`           | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/fill-eq-vertical.webp`   | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/fill-eq-amber.webp`      | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/switch-off.webp`         | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/switch-on.webp`          | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/thumb-bar.webp`          | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/thumb-block.webp`        | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/controls/thumb-diamond.webp`      | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/decor/glow-pool.webp`             | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/decor/machinery.webp`             | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/decor/pipe-run-flip.webp`         | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/decor/pipe-run.webp`              | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/frames/frame-flesh.webp`          | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/frames/frame-inset.webp`          | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/frames/frame-plate.webp`          | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/frames/frame-rust.webp`           | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/frames/frame-tank.webp`           | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/frames/frame-window.webp`         | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/icons/clear.svg`                  | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/icons/close.svg`                  | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/icons/maximize.svg`               | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/icons/minimize.svg`               | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/icons/mute.svg`                   | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/icons/next.svg`                   | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/icons/open.svg`                   | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/icons/pause.svg`                  | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/icons/play.svg`                   | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/icons/previous.svg`               | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/icons/repeat-one.svg`             | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/icons/repeat.svg`                 | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/icons/restore.svg`                | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/icons/shuffle.svg`                | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/icons/stop.svg`                   | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/icons/volume.svg`                 | none (hand-written SVG)                 | Original, MIT                                                                                                                      |
| `assets/preview.webp`                     | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/textures/blood-tile.webp`         | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/textures/flesh-tile.webp`         | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/textures/grain-tile.webp`         | none (procedural)                       | Original procedural film grain: seeded noise generated in the build script, no reference pixels                                    |
| `assets/textures/grime-tile.webp`         | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/textures/rust-tile.webp`          | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
| `assets/textures/slime-tile.webp`         | `docs/design/references/zombieskin.png` | AI-generated image supplied by the project author; derived crops/edits by Kiro; generating tool: ChatGPT (OpenAI image generation) |
