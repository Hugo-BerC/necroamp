# Biomechanical Nightmare: artistic redesign proposal (Phase B)

Status: proposal only. Nothing was implemented, rendered or run.

**Inputs read:** the audit (`biomech-redesign-audit.md`), the artwork contract JSON (all 51 slots) and the skin-development skill. I did not open `skin-manifest.md` or the contract `.md`. I relied on the audit's citations of `manifest.ts` limits (button 20-96, `iconScale` 0.3-0.9, 8 button styles, 16 surfaces, 96 assets).

**Assumptions** (the frontend engineer must verify these against the code):

- The layer, decor and surface features exist as the audit describes them.
- Nothing here needs a new schema field except the one optional change in section 11.

**Naming:** the skin display name stays "Biomechanical Nightmare". Directory and id stay `biomechanical-nightmare`.

---

## 1. Art direction

**Concept: "The Resonator".** The player is a purpose-built alien instrument that was grown and machined at the same time. It is a single dark chassis, a forged slab of blackened titanium with a sculpted, spine-like load-bearing structure running through it. Instruments are recessed into the slab like cockpit modules. The controls are machined, and the structure around them is grown. The two stay in separate visual layers so you can always tell which is which.

**Mood:** cold, silent, pressurised, expensive. Light is rare and purposeful. Most of the screen is deep shadow. Emerald appears only where something is live: the playing state, active toggles, the energy core, meters, the focused element and the current row.

**Three-tier rule.** This answers the audit's finding that functional controls blend with decoration.

| Tier | What | Look | Opacity and light |
|---|---|---|---|
| 1. Instrument | Transport keys, sliders, thumbs, switches, track display, spectrum, playlist text | Crisp, machined, high contrast, flat-lit, no organic form | Full contrast. All emerald lives here. |
| 2. Chassis | Window slab, panel bezels | Brushed dark titanium, thin bevels, one language | Matte, low light |
| 3. Structure | Ribs, conduits, armour plates, core housing | Sculpted, desaturated near-black, edge-lit only | Never behind a control. Only in the gutters, the rail beside the transport, and the title bar flanks. |

**Hard rules:**

- No skull, face, eye, mascot or insect head. No mirrored two-eyed symmetry anywhere in the structure, so nothing can be read as a face.
- No marbling, no tiled organic texture, no random pipe fields.
- Rivets only as 4-6 deliberate fasteners on the chassis corners and the hero rail. None on controls, sliders or panels.
- No Giger, Alien or franchise forms, logos, or recognisable compositions. Original forms only: the rib spacing, conduit routing and core shape are authored here.
- No text baked into any raster.

## 2. Palette

| Role | Hex | Use |
|---|---|---|
| Void | `#050707` | Deepest shadow, cavities, canvas base |
| Blackened steel | `#0B0E0E` | Chassis base, panel wells |
| Graphite | `#161B1B` | Chassis planes, key bodies |
| Dark titanium | `#2A3231` | Bevel mid-tones, brushed highlights |
| Titanium edge | `#4A5655` | Rim light on bevels, rail edges |
| Pale titanium | `#8A9896` | Inactive glyphs and tick marks (only on `#161B1B` or darker) |
| Bone-grey (structure) | `#3A3F3C` | Sculpted ribs and plates, desaturated, never greener than this |
| Emerald core | `#19E68C` | Active icon fill, thumb marker, fill bars, current row accent |
| Emerald mid | `#0FA866` | Lit state body, spectrum lower bands |
| Emerald deep | `#0A6B45` | Ambient glow tint, rail inner light, selected-row wash at low alpha |
| Emerald pale | `#B8FFE0` | Focus ring inner line, spectrum peak caps, play glyph when playing |
| Text primary | `#E6EFEC` | Track title, playlist titles |
| Text secondary | `#9FB3AE` | Artist, album, labels |
| Text tertiary | `#6F827D` | Durations, EQ frequencies (large enough to pass, see contrast) |
| Alert amber (sparing) | `#E0A23A` | Disabled-adjacent warnings only. Optional. Not used in the main UI. |

**Contrast targets** (the contrast report is a later deliverable):

| Pair | Target |
|---|---|
| `#E6EFEC` on `#0B0E0E` | about 16:1 |
| `#9FB3AE` on `#0B0E0E` | about 9:1 |
| `#6F827D` on `#0B0E0E` | about 4.6:1. Allowed only at 12 px or larger on `#0B0E0E` and darker. |
| `#19E68C` on `#161B1B` | about 9:1 |
| Key glyph (pale titanium `#8A9896`) on key face `#161B1B` | at least 5:1 |
| Focus ring `#B8FFE0` on `#0B0E0E` | at least 3:1 |

**Colour-independence.** State must not rely on colour alone:

- Pressed shows a 1 px drop and a darker inner shadow.
- Checked shows a lit LED strip and a lowered key plane.
- Disabled shows a lower-contrast, thinner glyph.
- Focus shows a ring.

The 2 px and 3 px emerald elements have a different shape from the 1 px titanium edges.

## 3. Materials

1. **Blackened titanium slab.** This is the chassis. It has fine anisotropic brushing along one axis only, with low-contrast grain (about 3% luminance variance). It has no tiled pattern. It is a single big asset (`bg-app`) with no visible repeat.
2. **Machined graphite keys.** Each key is a matte flat face with a thin bevel, one top-left highlight, and a recessed collar around it. There is no gradient across the face, only a subtle 2-stop shade.
3. **Sculpted bone-grey structure.** Matte, slightly waxy. It is edge-lit with a single cool rim light from the top-left and has deep ambient occlusion in the crevices. This is the only sculpted material.
4. **Conduits.** These are dark cable-like forms that run through the structure, with an occasional small emerald pulse point (static). They are part of the structure art. They are not repeated as tiles.
5. **Glass and light.** The spectrum window and track display are dark glass with slight inner shadow and an emerald diffuse glow only where light is emitted. Glow is baked into the assets. No runtime CSS blur.
6. **Emerald light.** Localised and small. It appears at the core, active LED slits, fill bars, the focus ring and the current row.

## 4. Visual language

- **Proportions:** long horizontal slab, with vertical structure ribs concentrated in one gutter, not mirrored.
- **Asymmetry:** the structure hero sits left-of-centre on the chassis side rail. The core sits low-left. The right side is cleaner and holds the playlist.
- **Corners:** chamfered 45° cuts at 4-6 px for all instrument modules (machined). Only the structure has organic curvature.
- **Edges:** 1 px titanium edge plus 1 px black line. No double-thick frames. Maximum panel bezel is 6 px, chassis outer rim is 10 px.
- **Depth:** by recessing (inner shadow) and one rim light. No drop-shadow stacks and no CSS blur filters.
- **Type:**
  - Display and labels: a clean engineered sans (system stack with `Bahnschrift` and `Segoe UI Semibold` fallbacks, no new font assets).
  - Numerals: system monospace, tabular.
  - No blackletter or ornamental faces. Title is the largest, 20-22 px semibold, not uppercase-tracked, so long titles stay legible.
  - Fonts remain system stacks, so no font licence record and no decision 14 font question.

## 5. Component hierarchy (visual weight, high to low)

1. Track display plus spectrum panel (the "instrument head").
2. Transport console, with play/pause as the single brightest focal object.
3. Seek and volume.
4. Playlist (large, but flat and calm).
5. Equalizer (collapsed visual weight: dark, thin rails, small lights).
6. Chassis structure (hero rail, title bar flanks): ambient only.
7. Window controls: small but clear.

Each level is expressed with size, contrast and position, not with extra glow.

## 6. Iconography

All icons are original SVG on a 24 unit viewBox, optically aligned, filled shapes (no hairlines). Corners are slightly rounded (r=1.5). Minimum stroke or feature size is 2 units, so they hold up at 20 px. No ribs, hatching or texture on glyphs. Glyph colour comes from the SVG fill and the lit variants come from separate state assets (or `iconScale` and tint if the engine supports it. Assume it does not recolour background-image SVGs, per the audit, so ship `-lit` variants where needed).

Sizes of the controls (CSS px, hit area equals button size; ring room is added by the layout, see section 10):

| # | Control | Button size | Glyph size (about 55% of key) | Glyph description |
|---|---|---|---|---|
| 1 | Previous | 44x44 | 24 | Vertical bar on the left, then a left-pointing solid triangle touching it (the universal "skip back"). Bar 3 units wide. |
| 2 | Play | 64x64 | 34 | Single right-pointing solid triangle, rounded corners, optically shifted 1 unit right so it looks centred. Nothing inside it. |
| 3 | Pause | 64x64 (same key, `playingFace`) | 34 | Two vertical bars with equal width (5 units), 5-unit gap, rounded ends. Nothing inside them. |
| 4 | Stop | 44x44 | 22 | Solid rounded square, 14 units. |
| 5 | Next | 44x44 | 24 | Mirror of Previous: right-pointing triangle, vertical bar on the right. |
| 6 | Shuffle | 40x40 | 22 | Two arrows that cross in an X. Each ends in a solid arrowhead on the right. Stroke 2.2 units. |
| 7 | Repeat | 40x40 | 22 | Rounded rectangle loop with a solid arrowhead on the top-right, and a "1" variant (`icon-repeat-one`) with a small solid "1" in the centre. |
| 8 | Eject / open | 40x40 | 22 | Solid upward triangle above a flat horizontal bar. Not styled as a toggle (see `openButton` in section 11). |

**Play/pause:** the same 64 px key, with `playingFace` swapping the face and glyph. When playing, the key body drops 1 px, the glyph becomes emerald pale, and a thin emerald LED slit lights along the lower rim of the collar. When paused or stopped, the glyph is pale titanium and the key is dark. This is a single state change, so it reads from across the room.

**Key states for every transport key:**

| State | Look |
|---|---|
| Normal | Graphite face, pale titanium glyph (`#8A9896`), 1 px bevel |
| Hover | Face 1 step lighter, glyph `#E6EFEC`, rim line brightens |
| Pressed | 1 px down, inner shadow, glyph `#E6EFEC` |
| Checked (shuffle, repeat) | Lowered plane, emerald LED slit under the glyph, glyph `#19E68C` |
| Disabled | Face darker, glyph `#4A5655`, no bevel highlight |
| Focus-visible | 2 px `#B8FFE0` ring with 2 px offset, plus 2 px of free space around the key so the ring is never clipped |

Window buttons are a separate shape: 28x22 rectangles with a 3 px chamfer (not circles). Minimise, maximise/restore and close each have their own SVG glyph. Close gets a small red-free cue: the glyph brightens to `#E6EFEC` and the key gets an emerald edge on hover. No new red.

## 7. Asset inventory by contract slot

The contract has 51 slots. Totals under this proposal: **12 removed, 29 replaced, 10 kept or verified, plus 4 new, with 16 existing icon SVGs reviewed**. Slot ids below match the contract. Anything marked EXT needs externally produced artwork.

### 7.1 What code generation can and cannot do

`sharp` 0.35.6 rasterises SVG and does pixel operations (blur, composite, noise, tint). The scripts in `art-src/biomechanical-nightmare/*.mjs` author the SVG.

| Can do at professional quality | Cannot do at professional quality |
|---|---|
| All icons and glyphs (vector). | Sculpted, organic, lit 3D forms: ribs, vertebral spines, armour plates with realistic relief and ambient occlusion. |
| Machined keys, thumbs, switches, rails and fills: bevels, collars, LED slits, rim light, drop shadows. | A convincing hero chassis structure with painted depth. Procedural curves and turbulence (the current approach) produce the "noise without composition" the audit identified. |
| Brushed titanium (anisotropic grain via noise plus 1-axis blur). | Realistic Giger-like organic surface detail. |
| Flat instrument panels, spectrum and display glass, 9-slice machined bezels. | Authored compositional painting with a single consistent light source across a large structure. |
| Placeholder artwork card (clean dark with a mark). | |

Consequence: the chassis hero structure must come from an external artist or a licensed, provenance-recorded source (open decision 14). I will not ship a code-generated substitute for it. In its place the skin ships a clean machined chassis with no structure. That is a fully valid, professional-looking fallback, but without the biomechanical hero.

### 7.2 Backgrounds

| Slot | Action | Notes |
|---|---|---|
| `bg-app` | **Replace** | Code: brushed blackened titanium slab, lit gently from top-left, deep vignette, no pipes. 2400x1600 WebP. A single large image, no visible repeat. Add EXT structure as a layer (see `decor-exoskeleton`). |
| `bg-visualizer` | **Replace** | Code: dark glass instrument face with a recessed etched grid and a faint depth gradient. No tunnel image. |
| `bg-titlebar` | **Replace** | Code: calm brushed bar with a bevel. Left and right 200 px kept clear. |
| `bg-titlebar-tile` | **Remove** (optional slot, unused) | |
| `bg-artwork-placeholder` | **Replace** | Code: clean dark panel, with a centred, simple, non-figurative mark (concentric segmented ring). Not marbled, not an RGB test image. |
| `preview` | **Replace** | Regenerate last, from the finished skin. |

### 7.3 Materials

| Slot | Action |
|---|---|
| `mat-organic-bone` | **Remove** |
| `mat-ribbed-machinery` | **Remove** |
| `mat-dark-membrane` | **Remove** |
| `mat-cable-tendon` | **Remove** (not required) |

Reasons: all four are tiled organic or tube textures that cause the repetition and marbling the audit found. Materials are now baked into single large assets (`bg-app`, frames). Group `materials` is empty. This frees 2.0 MB of budget. The contract's per-group counts change accordingly.

### 7.4 Frames (one chassis plus distinct thin bezels)

Different treatment per panel, not the same frame everywhere.

| Slot | Action | New treatment |
|---|---|---|
| `frame-window` | **Replace** | Outer chassis rim, 10 px (down from 24), slice 20 / width 10. Brushed titanium with a bevel and 4 small corner fasteners. Corners unique. Edge strips with no features. |
| `frame-visualizer` | **Replace** | Instrument bezel, 6 px: a dark chamfered lip around glass, with a thin emerald edge light on the inner bottom edge only. |
| `frame-equalizer` | **Replace** | 4 px thin recessed bezel, graphite. Almost invisible, so the faders are the focus. |
| `frame-playlist` | **Replace** | 4 px flat dark bezel. No ornament. |
| `frame-transport` | **Replace** | 8 px console bezel: a raised machined shelf with a recessed collar. Edges `repeat`, as the contract says. |
| `frame-artwork` | **Replace** | 6 px with chamfered corners and a flush dark mat, so album art is the focus. |

All are code-generated (bevels and edge lights are within `sharp`/SVG capability). Seam rule: no feature crosses an edge strip boundary. Slices are authored at 2x of the CSS border width, as the contract requires. The audit noted the current manifest breaks this (40 to 12/16), so the new manifest must set the contract widths.

Track info, seek and volume do not each get an `iron` frame. They sit inside one console surface and are separated by thin etched dividers (inline in the surface art), not three boxes.

### 7.5 Controls

| Slot(s) | Action | Notes |
|---|---|---|
| `play-core-normal/hover/pressed/playing/disabled` (5) | **Remove and replace** with the same count under new ids `key-play-*` (see 7.7). Same dimensions semantics. | Eye-socket art discarded. New art: 64 px key (CSS) at 2x = 128x128. Code-generated. |
| `transport-normal/hover/pressed/disabled` (4) | **Replace** | 44 px key face at 2x = 88x88 (was 64x64 shown at 28). Content: graphite face with collar. Glyph stays an SVG overlay. |
| `toggle-normal/hover/pressed/checked/disabled` (5) | **Replace** | 40 px key at 2x = 80x80. `toggle-checked` has a lit LED slit, distinct from hover. |
| `switch-off`, `switch-on` | **Replace** | Bypass: machined slide switch 48x24 with a lit state LED. |
| `thumb-eq-fader` | **Replace** | 24 px wide by 14 px tall machined cap (rectangle, chamfered) with a 2 px emerald centre marker line. Not an orb. Hit zone is 24 px wide. |
| `thumb-preamp-vertebra` | **Replace and rename** to `thumb-preamp` | Same cap shape, slightly wider (30x14), amber-free. The name "vertebra" is dropped. |
| `thumb-volume`, `thumb-seek` | **Replace** | 14 px wide by 24 px tall machined bar-cap with an emerald marker line. Reads as a precision slider, not a bead. |
| `track-eq-vertical` | **Replace** | Thin recessed channel, 8 px wide at CSS, with tick marks at 0 and +/-6, +/-12 dB. Clearly defined vertical rail. |
| `track-seek`, `track-volume` | **Replace** | Recessed channel 10 px tall, inner shadow, endpoint caps. Seek has 5 ticks. Volume has a taper wedge hint at the right. |
| `fill-eq-vertical`, `fill-seek`, `fill-volume` | **Replace** | Emerald fill, flat with a thin brighter top edge. Sized to the padding box, so the geometry problem in audit 3.1 and 3.5 does not recur. |

All code-generated.

### 7.6 Decorations (structure)

| Slot | Action | Notes |
|---|---|---|
| `decor-skeletal-top` | **Remove** | Skull-like. Layout entry also removed. |
| `decor-skeletal-bottom` | **Remove** | Same motif. |
| `overlay-artwork-membrane` | **Remove** | |
| `decor-organic-tubes` | **Remove** | Tube clutter. |
| `decor-mechanical-tendons` | **Remove** | |
| `decor-exoskeleton` | **Replace, EXT** | Becomes the **spine and rib structure** along the left side rail. See 7.8. |
| `decor-alien-architecture` | **Replace, EXT** | Becomes the **title-bar flank structure** (a low, wide plate and conduit band). See 7.8. |
| `overlay-luminous-bloom` | **Keep or verify** | Used once, at very low opacity, behind the core only. Static fallback required when reduced motion is set. |
| `overlay-luminous-streak` | **Remove** | Not needed. |

### 7.7 New slots (4)

| New slot | Purpose | Producer |
|---|---|---|
| `decor-core` | Abstract energy core in a recessed housing: a concentric segmented ring with a small emerald centre, no eye-like symmetry (offset inner element, three unequal segments). About 160x160 CSS. | Code for the housing and ring. EXT optional for a richer lit core. |
| `plate-console-divider` | Etched divider and bracket for the console (separates track info, seek, volume). | Code |
| `icon-*` replacements (9 transport icons) plus lit variants | See section 6. | Code (SVG) |
| `key-play-normal/hover/pressed/playing/disabled` | Renamed from `play-core-*`, 128x128 at 2x. | Code |

Net slot count: 51 contract slots minus 12 removed, plus 4 new groups (about 11 files) lands at about 50 files, within the 96-asset budget. Rough bytes are well inside 24 MiB. Largest raster remains `bg-app` (under 1.5 MB).

### 7.8 What must be produced externally (by slot id)

These need a human artist, or a source whose provenance and licence the user decides on (open decision 14). Do not substitute generated art.

| Slot | Required artwork |
|---|---|
| `decor-exoskeleton` | Sculpted spine, rib and conduit structure on a transparent background. Vertical, about 360x1100 px at 2x. Bone-grey `#3A3F3C`, single top-left rim light, occlusion in crevices. No face or skull forms, no symmetry that reads as eyes. Transparent edges so it merges with the slab. |
| `decor-alien-architecture` | A low, wide armour-plate and conduit band for the title-bar flanks, 1200x300 at 2x, transparent, same lighting. Must keep the centre 40% quiet and the outer 200 px away from the window buttons. |
| `bg-app` structure layer (optional) | If the artist can also paint a subtle sculpted relief integrated into the slab, deliver it as a second layer. Not needed if the two decor slots arrive. |
| `decor-core` (optional upgrade) | A richer lit core with real depth. The code version is acceptable as the default. |

**Fallback until delivery:** the skin ships complete without them. The chassis is a clean machined slab, and the `decor-core` code version provides the only emerald point of interest. Describe this in the PR so reviewers know the biomechanical hero is pending.

**Provenance:** every file gets an entry in `skins/biomechanical-nightmare/LICENSE-ASSETS.md` and `docs/assets.md` (author, source, licence, tool, date). Generated files record the script path and `sharp` version. For the external pieces, the user must record the decision before they are added.

## 8. Composition per area

```text
880+ wide, full variant (1180x760 reference)

┌──[ chassis rim 10px ]──────────────────────────────────────────────────┐
│ ▓▓plate▓▓  NECROAMP · title bar 34px ·  BIOMECH                [_][□][x]│
├────────┬───────────────────────────────────────────────┬───────────────┤
│ spine  │ ┌─TRACK DISPLAY──────────────┐ ┌─ARTWORK─┐   │ PLAYLIST      │
│ ribs   │ │ TITLE (22px, dominant)     │ │  256²   │   │ ▌ now playing │
│ (EXT)  │ │ artist · album   03:41     │ └─────────┘   │   row         │
│        │ └────────────────────────────┘               │   row         │
│        │ ┌─SPECTRUM (instrument glass)───────────┐    │   row  ...    │
│  ◎core │ │ ▂▃▅▇█▇▅▃▂▃▅▆▇▆▄▂                       │    │               │
│        │ └──────────────────────────────────────┘    │ [toolbar]     │
│        │ ┌─CONSOLE──────────────────────────────┐    ├───────────────┤
│        │ │ seek ──────●──────────  01:12 / 03:41│    │ EQ  pre│bands │
│        │ │ [⏮][⏹][  ▶  ][⏭] [⏏][🔀][🔁]  vol ──●│    │ ▏▏▏▏▏▏▏▏▏▏▏▏ │
│        │ └──────────────────────────────────────┘    │               │
└────────┴───────────────────────────────────────────────┴───────────────┘
```

(The icons in the sketch stand in for the SVG glyphs. Final layout numbers must be checked in a browser, see section 10.)

### 8.1 Window chassis

- Outer rim 10 px (reduces the audit's 24 px loss to 20 px total). Title bar 34 px. Brushed titanium slab. Four small corner fasteners only.
- Left side rail (about 56 px at ≥1000): hosts `decor-exoskeleton` (EXT) and `decor-core` low in the rail. This is the only place structure appears next to the player body. The rail is wide enough for the structure and narrow enough that the content area stays large. At 880 wide the rail collapses to 28 px and the core is hidden.
- The structure is part of `bg-app` or a layer under the content, never above controls.

### 8.2 Transport console

- One console surface (`frame-transport`, 8 px) holds seek, transport and volume as three rows or two rows depending on the variant. Not three separate boxes.
- Transport row: `prev 44 | stop 44 | PLAY 64 | next 44` as the main cluster, then a 16 px gap, then `open 40 | shuffle 40 | repeat 40`. Gaps within a cluster are 10 px, so there is room for focus rings.
- Row height 96 px (64 key plus 2x6 ring room plus 2x8 inset). Width needed is about 44x3 + 64 + 40x3 + 6x10 + 16 = 392 px plus 24 px inset and frame = about 416 px. So the transport runs full width of the main column (see variants), not the 250-330 px column.
- Play/pause key sits on a raised collar and is the only element with a collar that large. It is centred in the cluster so its position is stable.
- Open/shuffle/repeat have a smaller, darker key and no collar, so they read as secondary.

### 8.3 Track info display

- Recessed dark glass module, 6 px chamfer. Dividers etched.
- Title: 22 px semibold `#E6EFEC`, left-aligned, one line with ellipsis (full title as `title` tooltip is renderer behaviour, outside scope).
- Artist: 14 px `#9FB3AE`. Album: 12 px `#6F827D`, italic off. A thin separator line between them rather than a `·` dot.
- Duration: 14 px tabular monospace, right-aligned, emerald deep tint `#19E68C` only on the current-time part. Needs the optional renderer change (section 11). Until then duration stays in the seek row, which is acceptable.
- No `3px double` border and no uppercase display type.

### 8.4 Spectrum panel

- Dark glass (`bg-visualizer`) in a 6 px chamfered bezel. One frame only: the nested `vis` double frame is removed in the manifest (region surface and screen surface must not both be framed).
- Bars: emerald gradient from `#0A6B45` at the base through `#0FA866` to `#19E68C`, with `#B8FFE0` peak caps. Subtle etched grid (static in the `bg-visualizer` art), not drawn per frame. `scanlines: false`, `grid: false` in the manifest because the grid is baked.
- Depth: baked inner shadow at the top and sides, a faint reflection line at the base. Zero per-frame cost.
- Taller than now. Target at least 120 px of canvas at 1180x760 (audit measured 30-45).
- Existing modes (spectrum, waveform, needle) are untouched. Waveform and needle use the same emerald scheme.

### 8.5 Seek and volume

- Seek: recessed channel 10 px tall, 24 px tall hit area (native input covers it), bar-cap thumb 14x24 with an emerald marker line. Fill is emerald, flat. Tick marks every 25% in the rail art.
- Volume: same language, 120-160 px wide, speaker icon on the left (kept, verify weight). Mute button 32x32 uses the toggle key style.
- Time labels are 14 px monospace above the seek rail (existing `timePlacement`).
- Focus ring 2 px `#B8FFE0`, with the region inset at least 6 px so it is not clipped.

### 8.6 Equalizer

- Recessed panel, thin bezel (`frame-equalizer`), no texture. The lower half fills with real faders, not empty space.
- 10 vertical rails (8 px wide), 24x14 cap thumbs. Rails are tall (use the full region height) and unlit rails have visible ticks at 0 dB, +/-6 and +/-12.
- Preamp is a distinct module on the left: its own recessed well, wider cap (30x14), a bypass switch under it, and a 2 px etched vertical divider with a 16 px gap before the bands. It is the only fader with an "ON/OFF" switch.
- Band labels (31 Hz ... 16 kHz) at 12 px `#9FB3AE`. dB values shown (`showValues: true`) at 11 px `#9FB3AE`, tabular. This changes the manifest from `false` and needs row height for them.
- Discreet light indicators: one 2 px emerald LED strip under each band that lights when the band is not at 0 dB. This is baked into fill/track art states only if the engine supports a per-state asset. If not, skip it and rely on the emerald fill.
- Cap `max-height: 280px` in `equalizer-view.module.css` means the board will not fill tall windows. This is an engine CSS limit, see section 11.

### 8.7 Playlist

- Flat, near-black list (`#0B0E0E`), no texture, thin 4 px bezel.
- Row height 36 px (roomy but dense). Title 14 px `#E6EFEC`, artist 12 px `#9FB3AE`, duration right-aligned monospace 12 px `#6F827D`.
- Zebra: `#0B0E0E` and `#101515` (difference is visible but quiet). Raise to `#121818` if the contrast check fails.
- **Hover:** `#161B1B` background with a 1 px `#2A3231` bottom edge.
- **Now playing:** `#0A6B45` at 35% alpha wash, 3 px emerald `#19E68C` left bar, title bold `#E6EFEC`, small animated-free "playing" glyph (static speaker bars) at the left of the row.
- **Selected:** the engine has no selected state today (audit 3.2). Selection shares the hover treatment until the engine adds it. State this limit in the handoff.
- Toolbar: 32 px keys using the toggle key family (40 px is too large for a list toolbar, so 32 px is a deliberate smaller size). Add, remove and clear are distinct icons (`icon-clear` verify). The row action buttons stay 20x20 (hard-coded), see section 11.

### 8.8 Window controls

- 28x22 chamfered rectangles on the right of the title bar, 6 px apart, on a recessed strip. Glyphs 12 px, pale titanium, with hover `#E6EFEC` and a visible edge. Close has the same shape as the other two and differs only in glyph. On macOS the native controls are used and none of these are drawn (existing behaviour).
- They have their own SVG faces, not the transport faces.

## 9. Behaviour at the three window sizes

All numbers are layout arithmetic and must be checked in a browser (the audit flags the same limit).

| | 880x640 (minimum) | 1180x760 (preferred) | 1600x1000 |
|---|---|---|---|
| Chassis rim | 10 px (saves 28 px over today) | 10 px | 10 px |
| Side rail with structure | 28 px strip, structure and core hidden | 56 px, structure visible | 72 px, structure plus core visible |
| Variant | Compact: single column | Full: main column plus right column (playlist over EQ) | Full, wider gutters |
| Track display | 76 px tall, title only plus artist on line two | 96 px, title, artist, album | 112 px |
| Spectrum canvas | at least 80 px | at least 120 px | at least 180 px |
| Console | Seek on its own row, transport row below with all 7 keys at full size, volume beside seek | Same, as one console | Same, more air |
| Playlist | Moves below, minimum 4 visible rows | 8-9 rows | 14+ rows |
| EQ | Collapsed to the preamp plus bands at minimum fader height 110 px, values hidden | Full, with values | Full, values, tall faders |
| Decor | Core hidden, exoskeleton hidden, bloom hidden | All visible | All visible |

**Rules:**

- The 7 transport keys never shrink below 40 px at any size, and play/pause stays 64 px.
- Compact variant order: track display, spectrum, console, then a tabbed or stacked playlist and EQ. Row heights are set so the console is always visible without scrolling.
- If the stack needs more than 640 px at the minimum, lower `window.minSize.height` is not the answer. Reduce the EQ's minimum height and hide the artwork card at compact (the layout variant can omit the region).
- Decor layers anchor to edges and use `sizing.heightPercent` with `fit contain`, so they scale rather than stretch.
- Bitmap bezels are 9-slice at 2x, so they stay sharp at any size.

## 10. Reduced motion and performance

- Everything is static. The only optional motion is `overlay-luminous-bloom` breathing, and it is off under reduced motion (static frame at 0.5 of the peak opacity).
- No CSS `filter: blur`, no `backdrop-filter`, no animated gradients. All glow is baked into WebP.
- Spectrum depth is baked. Per-frame work is unchanged from today.
- Total new raster weight stays under about 6 MB (largest: `bg-app`, up to about 1.4 MB).

## 11. Engine changes

**None are required for sizes.** The audit confirmed buttons accept 20-96 px, so 40-64 px works. `controlSize` (28-56) only feeds a fallback variable, and every button here sets an explicit size.

The needed fixes are manifest-only: a full-width transport row via `layout.variants`, row height of about 96 px, gaps of 10 px or more, and an inset of 8 px or more so the focus ring is not clipped.

**One optional, backward-compatible change (recommended):**

`components.transport.openButton?: <styleKey>`, falling back to `toggleButton` when omitted.

- *Why:* eject is a momentary action and should not look like the checked-state toggles for shuffle and repeat. Without it, eject shares the toggle key and its `checked` art, which never applies but makes the style choice awkward.
- *Files:* `src/shared/skins/manifest.ts` and `docs/design/skin-manifest.md`. Owner: frontend-engineer. `schemaVersion` stays 1. Other skins are unaffected, and it uses 1 of the 8 style slots (the skin currently uses 6).
- *Fallback if declined:* use the `toggle` style for the eject key. Its distinct glyph and the absence of a checked state keep it recognisable.

**Other limits that the skin works around** (frontend-engineer decides whether to change them):

| Limit | Workaround in this skin |
|---|---|
| No `selected` playlist state | Selection reuses hover styling |
| Row action buttons fixed at 20x20 | Accept. Hit area is larger via row click |
| Track info has no duration prop | Duration stays in the seek row |
| `.board { max-height: 280px }` in the EQ | Accept. At 1600x1000 the board is centred, with the recessed panel visible around it |
| Region body `overflow: hidden` clips focus rings | Handled with an 8 px inset in the manifest |
| Fill art uses the padding box | Fill assets are authored to the exact padding box |

## 12. Delivery plan (one pass)

1. Remove the listed slots and their manifest and layout entries. Delete the skull-related generator code.
2. Rewrite the generators: the key, thumb, rail, fill, switch, bezel, glass and brushed-titanium builders. Keep them in `art-src/biomechanical-nightmare/*.mjs`, driven by `scripts/build-biomech-art.mjs`.
3. Redraw the 9 transport icons and check the remaining 7 icons for weight.
4. Rewrite `skin.json` surfaces, button styles, slider styles and layout variants (new geometry in sections 6 and 8, tokens from section 2).
5. Update `LICENSE-ASSETS.md`, `docs/assets.md`, the contract (`.md` and `.json`) and `biomechanical-visual-overhaul.md`.
6. Ship the fallback chassis. Hold `decor-exoskeleton` and `decor-alien-architecture` as EXT slots (section 7.8).

**Handoffs:**

- **frontend-engineer:** optional `openButton`, and decisions on selected state, duration prop and EQ board height.
- **qa-engineer:** update `bundled-skins.integration.test.ts` (asset counts), `skin-contrast.test.ts` and the e2e spec for the new minimum layout. Add tests that no decor layer overlaps the window buttons or transport.
- **User (decision 14):** choose the producer and licence for the two external artwork slots.
- **Contrast report:** to be written once the manifest is final, using the targets in section 2.
