# Biomechanical Nightmare redesign: assets that need external production

One contract slot is not shipped, and one is shipped only as a code-made stand-in. Code generation cannot produce sculpted, lit, organic-mechanical relief at professional quality.

- decor-exoskeleton ships as a code-drawn spine (vertebral column, swept ribs, clamped conduit) added in the review fix pass. It reads as a restrained structural layer but is flat vector work. A sculpted, lit replacement from an external artist would raise the quality. Keep the file name and size so it drops in.
- decor-alien-architecture is not shipped and stays empty.

Open decision 14 in `structure.md` still applies. The user must choose the producer and the licence before the files are added. Nothing is blocked: the skin is complete and consistent without them.

## Slots

| Contract slot id | File to deliver | Size | Role |
|---|---|---|---|
| `decor-exoskeleton` | `skins/biomechanical-nightmare/assets/decor/decor-exoskeleton.webp` | 112x1000 px (56x500 CSS), alpha, 2x | Sculpted spine, rib and conduit structure for the left rail (the 56 px column next to the energy cell). Anchored left, vertically centred. |
| `decor-alien-architecture` | `skins/biomechanical-nightmare/assets/decor/decor-alien-architecture.webp` | 1200x300 px (600x150 CSS), alpha, 2x | Low, wide armour-plate and conduit band for the title-bar flanks. Centre 40% quiet, outer 200 px clear of the window keys. |

Machine-readable entries (marked `"producer": "external"`): `docs/design/biomechanical-artwork-contract.json`.

## Brief for the producer

- Palette: bone grey `#3a3f3c` and darker, desaturated. Never greener than that. Emerald `#19e68c` only as a few tiny live points.
- One light: a cool rim light from the top left, deep crevice occlusion, matte waxy surface.
- Transparent background with soft transparent edges, so the part merges with the titanium slab.
- Forbidden: skulls, faces, eyes, insect heads, mirrored two-eyed symmetry, text, logos, anything recognisable from Giger, the Alien films or any other franchise. Original forms only.
- Must not sit behind or compete with controls. They occupy the rail and the title-bar flanks only.
- Under 384 KiB (spine) and 512 KiB (band) as WebP.

## To integrate once delivered

1. Record author, source and licence in `skins/biomechanical-nightmare/LICENSE-ASSETS.md` and `docs/assets.md`.
2. Add the files, then add the asset keys to `skin.json` `assets` and entries to `layout.decor`. For example the spine: `anchor: left`, `offsetX: 20`, `width: 56`, `height: 400`, `layer: behind`, `motion: none`. Keep the spine clear of `decor-core` (the cell sits at the vertical centre of the rail, 84 px tall).
3. Check at 880x640, 1180x760 and 1600x1000.

## Also not done, by design

- Selected playlist state, a duration prop for track info and a taller equalizer board need engine changes. They are outside this redesign (no engine change was made). See the proposal, section 11.
