> **Superseded.** This document describes the 1.0 artwork (tube frames, skull ornaments, eye-socket play key, tiled materials). All of that was removed in the 2.0 redesign. Current direction: docs/design/biomech-redesign-proposal.md. Current asset list: docs/design/biomechanical-artwork-contract.md.

# Biomechanical Nightmare: visual overhaul (Phase 1 review and proposal)

Sources: `biomechanical-artwork-contract.{md,json}`, `skin-manifest.md`, `skins/biomechanical-nightmare` (`skin.json` 30 KB plus 50 SVG assets, about 140 KB in total).

## Canonical visual reference (user mockup, not on disk)
- Monochrome gunmetal and bone-silver sculpted frame: ribbed tubes, vertebrae, tendons, hose bundles and skeletal arches around every panel.
- Skull or insectoid ornament at top centre and bottom centre. A dim ribbed-arch tunnel recedes to pale green-white light at the bottom.
- Black-teal background of cables and pipes. Muted sea-green (`#4fbf8f` family) appears only on active elements.
- Panels are dark glossy insets inside organic bone-like rims. EQ faders are thin spine or tendon rods with bulb or vertebra thumbs that glow green. The pause button is round, in an eye or orifice-like socket.
- Layout: title bar (logo, min/max/close); now-playing card (art, title, artist, album, spectrum, seek with diamond thumb, time); transport row with large central play/pause; left nav; centre playlist; right 10-band EQ; status chip; skin selector.
- Art is original. No Alien, Giger or other franchise art, names or logos.

## Why the skin reads weak now
- **Assets are tiny vector sketches.** The 50 SVGs average about 2.8 KB. Most are flat fills with a few strokes. Only `tunnel.svg`, `preview.svg` and `cable-tile.svg` (11 to 27 KB) carry real detail. Nothing has a lit surface, specular highlight, subsurface tint or grain.
- **Frames are generic.** `frame-bone`, `frame-tube`, `frame-hose`, `frame-arch` and `frame-window` are one-motif nine-slice borders. The edge strips are a repeated pattern and the corners are barely different from the edges. They read as outlined rectangles, not grown structure.
- **One frame width everywhere.** Borders are thin (a few px). The mockup's heavy rims, which give every panel depth, are missing, and there is no outset glow or overlap onto neighbouring panels.
- **Panels share one look.** Playlist, EQ, visualizer, artwork and transport differ by tint, not by anatomy. Nothing separates primary zones (now-playing, EQ) from secondary ones (status, playlist).
- **Controls are flat discs.** `face-eye`, `face-socket`, `face-toggle` are about 1.7 to 3 KB. Play and pause share one face, so the state is carried only by the icon. There is no wet highlight or recessed socket.
- **Sliders look like UI widgets.** `groove-v` and `groove-h` are the same texture rotated, with no fill art. Thumbs (`thumb-bulb`, `thumb-gem`, `thumb-vertebra`) are about 1 KB, so the "spine rod with bulb" read is lost.
- **Decor does not sell the fantasy.** `orn-top` (5 KB), `orn-bottom` (3.4 KB), `bloom`, `streak` and `membrane` are small, fixed-size, low-opacity overlays. They disappear at 1180x760 and do not scale with the window.
- **Background is the only deep asset.** `tunnel.svg` is good but sits under flat panels, so there is no layered depth between background, frame and inset.

## Improvement per area
| Area | Change |
|---|---|
| Overall frame | Heavy `frame-window` (24 CSS px, up to 96 for outer rim) of ribbed tube and vertebra chain, with unique corner art (vertebra knuckles and skeletal arches) and tendon strips. `outset` 8 to 16 px for a faint green rim glow. Edge strips seamless, `repeat: round`. |
| Player / transport | `frame-transport` as a bone cradle with hose bundles. Large central play/pause in an eye socket, with separate `playingFace` (open lit eye for playing, closed lid for paused). Prev, next and stop sit in smaller recessed sockets with wet highlights. |
| Equalizer | The most theatrical panel. `frame-equalizer` becomes a ribbed rib cage. Each band gets a spine rod track (`track-eq-vertical`, nine-slice) with a dark vertebrae pattern. A raster fill glows sea-green up to the value. Preamp thumb is a wider vertebra. Background is `mat-ribbed-machinery`. |
| Playlist | Dark glossy membrane inset (`mat-dark-membrane`) inside a bone rim with sinew-wrapped corners. Row selection keeps the muted green. Frame is quieter than EQ to keep hierarchy. |
| Visualizer | Dark glass inset. `frame-visualizer` has a thin hose rim with a "sensor" lens look. `bg-visualizer` is a faint ribbed-arch perspective, so the green spectrum reads as light in a tunnel. |
| Buttons | Three families: eye (play), socket (transport) and toggle (shuffle, repeat), each with normal, hover, pressed, disabled and, for toggles, checked art. Hover adds green rim light, pressed is recessed. Icons stay SVG and are not baked into faces. |
| Sliders / thumbs / tracks | Nine-slice tendon tracks for seek, volume and EQ, plus raster fill for the active section (green, with a bright leading edge). Thumbs are free-shape: diamond (seek), bulb (volume), bulb or vertebra (EQ). Pressed uses `pressScale`. |
| Metadata / artwork | `frame-artwork` is an eye-socket rim. `bg-artwork-placeholder` is a membrane with a faint embryonic sigil. `overlay-artwork-membrane` adds a wet sheen over the cover art. Title and artist use the display type token on a dark inset with a bone plate. |
| Window chrome | `bg-titlebar` is a ribbed spine with a cable tile, a bone logo plate and min/max/close in socket buttons. Hover turns the rim green. Close gets a stronger warm-free accent (still green family, not red). |
| Decorations | Skull or insectoid ornament at top centre and bottom centre (`decor-skeletal-top` and `-bottom`, larger and with `sizing`/`fit` so they scale). Tunnel light at the bottom is `decor-alien-architecture` plus `overlay-luminous-bloom` (breathe). Tubes, tendons and exoskeleton fragments in side gutters, away from controls. |

## Production plan
- **Authoring.** Hand-authored detailed SVG sources: multi-stop gradients, rim and key lighting, wetness specular highlights, ribbing, layered depth (back, mid, front groups), and procedural noise or grain via `feTurbulence` and lighting filters. Original shapes only.
- **Rasterization.** A committed script (`scripts/build-biomech-art.mjs`) renders sources to WebP or PNG at the contract pixel sizes. Fixed seeds, fixed encoder settings and pinned versions give byte-identical output on rerun. Any new tool (for example `sharp` or `@resvg/resvg-js`) is a `devDependency` only, permissively licensed (Apache-2.0 or MPL/MIT checked and recorded), and is never bundled into the app.
- **Source location.** SVG sources live in `art-src/biomechanical-nightmare/`, outside `skins/.../assets/`, so they are not packaged. Only rasters referenced by `skin.json` go into the skin asset directory.
- **Provenance.** Update `docs/assets.md` and `LICENSE-ASSETS.md` with author, tool and licence for each file.
- **Order by impact.** (1) frames, (2) EQ track, fill and thumbs, (3) play and transport faces, (4) bg-app and decor, (5) the rest. Optional contract assets are skipped if budget runs short.

## Manifest fields in `skin.json` (schemaVersion 1)
All fields below are already in the engine's schema (`skin-manifest.md`). Where a field is missing in code, it is added as an optional v1 field. Existing skins stay valid.
- `frame.repeat`: `stretch|round|repeat|space` (round for edges, repeat for transport).
- `frame.outset` for glow beyond the border.
- `frame.width` up to 96 for the heavy outer rim.
- Decor `sizing` (`widthPercent`/`heightPercent`) and `fit` so ornaments scale with the region.
- Slider `trackFrame` (nine-slice) and raster `fillAsset`, both for seek, volume, EQ band and preamp.
- Button `playingFace`, a separate face for the pause state of the play button, plus per-state `states.*.face`.
- Raster assets declared with `type` webp or png. The 16 SVG icons remain.

## Byte budget
- Contract maximum is 12.78 MiB of the 24 MiB cap (backgrounds 3.16, materials 1.94, frames 2.31, controls 2.50, decor 2.88). This is the ceiling. The target is about 6 to 8 MiB through WebP quality tuning.
- 3 MiB per raster hard cap (largest planned file is 1.5 MiB).
- 64 Mpx decoded cap. The pack is about 8.8 Mpx.
- 96 asset keys cap. 51 contract assets plus 16 SVG icons is 67, leaving 29 spare. The 50 current SVGs are dropped from the manifest as they are replaced.
- The script prints per-file and total bytes and fails above these limits.

## Constraints kept
No schemaVersion change, no change to other skins, no remote loads, no new security surface, third-party skins stay disabled, skin switching keeps playback state.
